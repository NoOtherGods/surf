"""Makes the music: four tracks of about ten minutes, with ACE-Step 1.5 (MIT).

    pip install torch torchaudio diffusers transformers accelerate safetensors soundfile numpy scipy
    hf download ACE-Step/acestep-v15-xl-turbo-diffusers --local-dir work/model
    python scripts/music.py work undertow      # a track, or none for all of them

A track opens with its hook, a short piece that comes back later. Between its returns
stand movements: pieces of their own in the same key and tempo, made with the hook as
their example. The model fills in a few bars between each two with both sides given, so
it all runs on as one, and the end leads into the beginning. Then it is cut into parts
for the game: src/music/, which is not in the repository but in the database of the
live site, and src/tracks.js.
Everything made on the way is kept in the work folder; delete a file to make it anew.
"""
import json, re, subprocess, sys
from hashlib import sha256
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from scipy.signal import butter, lfilter, sosfilt

ROOT = Path(__file__).resolve().parent.parent
RATE, FRAME = 48000, 1920  # samples a second, and in one step of the model's own format (25 a second)
DELAY, SPARE, LAST = 1105, 0.1, 5  # see src/tracks.js
AROUND = 24  # seconds the model sees on both sides of what it fills in

# Lengths are in bars. order: [piece, from, to], where a piece is the hook or a movement with
# its seed; bridge: what is filled in between two; part: the size of a part in the game;
# early: how many steps (of 40 ms) a piece must move to fall on the beat of the hook;
# again: the seed of a bridge whose first one all but fell silent.
TRACKS = {
    'afterhours': dict(
        name='After hours', bpm=140, key='F minor', hook=12, bridge=6, part=14, early={},
        about='Late night melodic trap instrumental, half-time feel. Soft felt Rhodes electric piano plays a smoky, singable hook over lush minor ninth chords, tape saturation, distant city ambience, round gliding 808.',
        calm='Solo felt Rhodes electric piano playing slow, tender minor ninth chords and a sparse melody, soft warm pad behind it, tape hiss, distant city at night',
        order=[('hook', 0, 40), ('a-1', 8, 40), ('c-2', 4, 40), ('hook', 24, 40), ('b-4', 0, 40), ('d-3', 2, 42), ('hook', 8, 24), ('c-1', 6, 42), ('b-1', 0, 40)]),
    'undertow': dict(
        name='Undertow', bpm=128, key='D minor', hook=13, bridge=8, part=10, again={8: 2}, early={'a-1': 1, 'b-1': 1, 'c-1': 1, 'c-2': 1},
        about='Underwater ambient trap. Huge slow evolving analog pads, submerged filtered synth melody that drifts in and out, soft bubbling textures, long dark reverb, weightless half-time drums, very deep sub bass.',
        calm='Beatless underwater ambient soundscape, huge slow evolving analog pads, a distant filtered synth melody drifting in and out, long dark reverb',
        order=[('hook', 0, 40), ('a-1', 14, 38), ('b-4', 2, 10), ('c-2', 8, 38), ('hook', 8, 24), ('d-3', 0, 38), ('c-1', 0, 38), ('hook', 24, 40), ('b-1', 0, 38)]),
    'lowtide': dict(
        name='Low tide', bpm=80, key='A minor', hook=12, bridge=6, part=8, early={},
        about='Lo-fi chillhop meets trap. Warm jazzy clean electric guitar playing a relaxed, soulful lead melody, mellow upright bass doubled by soft 808, dusty vinyl crackle, brushed swung drums, jazz seventh chords.',
        calm='Solo warm clean jazz guitar, slow soulful chords and gentle melody, soft Rhodes pad, vinyl crackle',
        order=[('hook', 0, 24), ('c-2', 0, 24), ('b-4', 4, 24), ('hook', 8, 16), ('a-1', 0, 24), ('d-3', 0, 24), ('hook', 16, 24), ('b-1', 4, 24)]),
    'orbit': dict(
        name='Slow orbit', bpm=120, key='F# minor', hook=12, bridge=6, part=8, early={'c-2': 1},
        about='Dreamy alternative R&B instrumental, half-time trap drums. Reverb soaked mellow electric guitar arpeggios, warm analog synth bass, expressive smooth cello counter melody, wide dark synth chords, slow burning and hypnotic.',
        calm='Beatless dreamy ambient, reverb soaked electric guitar swells, slow expressive cello melody, wide soft synth pad',
        order=[('hook', 0, 36), ('c-2', 2, 38), ('b-1', 0, 34), ('hook', 8, 24), ('d-3', 0, 38), ('a-1', 4, 34), ('hook', 16, 32), ('c-1', 4, 34), ('b-1', 0, 14)]),
}
ALL = ' Mellow, laid back, moody but not sad, dark and warm tone, rolled-off highs. Humanised, swung hi-hats with tasteful trap rolls and triplets, deep smooth 808 bass with slides, snappy snare on the backbeat. Memorable melodic hook, smooth chord movement, sections that evolve. Professional, polished mix. Instrumental, no vocals.'
FORM = '[Intro]\n\n[Inst - main melody, drums enter]\n\n[Inst - variation, fuller]\n\n[Breakdown]\n\n[Inst - main melody returns]'
MOVES = {
    'a': (' A fresh lead melody answers the first one: flowing, singable, with new chords and an expressive solo.',
          '[Inst - new lead melody]\n\n[Inst - solo, flowing]\n\n[Inst - fuller, counter melody]'),
    'b': (' . Ambient music without drums or percussion, no beat, calm, spacious, mellow, intimate, warm and dark. Instrumental.',
          '[Ambient - no drums, soft chords]\n\n[Ambient - tender slow melody]\n\n[Ambient - calm]'),
    'c': (' Deeper and darker second half: a low, patient melody, sliding 808, sparse chords with a lot of space, half-time drums, hypnotic late night groove.',
          '[Inst - deep groove, low melody]\n\n[Inst - sparse, bass slides]\n\n[Inst - melody opens up]'),
    'd': (' Warm and hopeful closing section: gentle new melody over soft major sevenths, light drums, everything relaxed and wide.',
          '[Inst - gentle new melody, light drums]\n\n[Inst - warm, wide]\n\n[Outro - drums fade, soft chords]'),
}
OVER = ' A smooth, gradual transition from one section of the song into the next, the melody handing over naturally, music playing throughout.'


def bar(p):
    return 240 / p['bpm']


def length(p):
    return sum(b - a + p['bridge'] for _, a, b in p['order'])


class Maker:
    """The model, which is loaded when something is missing."""

    def __init__(self, work, id, p):
        self.work, self.id, self.p, self.pipe = work, id, p, None

    def run(self, file, **k):
        file = self.work / f'{self.id}-{file}.pt'
        if not file.exists():
            if not self.pipe:
                from diffusers import AceStepPipeline
                self.pipe = AceStepPipeline.from_pretrained(self.work / 'model', torch_dtype=torch.bfloat16)
            k = k.pop('make')() if 'make' in k else k
            keep = k.pop('keep', slice(None))
            with torch.inference_mode():
                x = self.pipe(vocal_language='unknown', bpm=self.p['bpm'], keyscale=self.p['key'], timesignature='4', num_inference_steps=8,
                              shift=3.0, output_type='latent', **k).audios
            x = x if x.shape[2] == 64 else x.transpose(1, 2)
            torch.save(x[:, keep].float().clone(), file)
        return torch.load(file).float()

    def hook(self):
        return self.run('hook', prompt=self.p['about'] + ALL, lyrics=FORM, audio_duration=80, generator=torch.Generator().manual_seed(self.p['hook']))

    def movement(self, name):
        def make():
            kind, seed = name.split('-')
            more, form = MOVES[kind]
            heard = torch.tensor(sound(self.work, f'{self.id}-hook', self.hook())[8 * RATE:74 * RATE], dtype=torch.float32).T
            return dict(prompt=self.p['calm'] + more if kind == 'b' else self.p['about'] + more + ALL, lyrics=form, audio_duration=80,
                        generator=torch.Generator().manual_seed(int(seed)), reference_audio=heard)
        return self.run(name, make=make)

    def piece(self, name):
        return self.hook() if name == 'hook' else self.movement(name)[:, self.p['early'].get(name, 0):]

    def bridge(self, i, left, right, n):
        def make():
            l, r = left[:, -AROUND * 25:], right[:, :AROUND * 25]
            given = torch.cat([l, torch.zeros(1, n, 64), r], 1)
            total, start, end = given.shape[1], l.shape[1], l.shape[1] + n
            seed = self.p.get('again', {}).get(i, 1)
            noise = torch.randn(1, total, 64, generator=torch.Generator().manual_seed(seed))
            self.pipe.prepare_src_latents = lambda dtype=None, **k: (given.to(dtype), total)

            def hold(pipe, j, _, k):  # what is there already stays as it is
                s = float(pipe.scheduler.sigmas[j + 1])
                x, known = k['latents'].clone(), (s * noise + (1 - s) * given).to(k['latents'].dtype)
                x[:, :start], x[:, end:] = known[:, :start], known[:, end:]
                return {'latents': x}

            return dict(prompt=self.p['about'] + OVER + ALL, lyrics='[Inst]\n\n[Transition]\n\n[Inst]' if seed == 1 else '[Inst - groove goes on, chords sustain, steady drums and bass]', audio_duration=total / 25, latents=noise.to(torch.bfloat16),
                        task_type='repaint', src_audio=torch.zeros(2, total * FRAME), repainting_start=start / 25, repainting_end=end / 25,
                        callback_on_step_end=hold, keep=slice(start, end))
        return self.run(f'bridge-{i}', make=make)

    def whole(self):
        """All pieces on one grid of bars, and the bridges between them."""
        p, at, placed = self.p, 0, []
        for name, a, b in p['order']:
            start, first, last = round((at - a) * bar(p) * 25), round(a * bar(p) * 25), round(b * bar(p) * 25)
            placed.append((start + first, start + last, name, first, last))
            at += b - a + p['bridge']
        total = round(at * bar(p) * 25)
        cuts = [(s, e, self.piece(name)[:, a:b]) for s, e, name, a, b in placed]
        out = []
        for i, (s, e, x) in enumerate(cuts):
            s2, _, y = cuts[(i + 1) % len(cuts)]
            out += [x, self.bridge(i, x, y, s2 + (total if i == len(cuts) - 1 else 0) - e)]
        return torch.cat(out, 1)


def sound(work, id, x):
    """From the model's format to sound, a stretch at a time."""
    file = work / f'{id}.wav'
    if not file.exists():
        from diffusers import AutoencoderOobleck
        vae = AutoencoderOobleck.from_pretrained(work / 'model/vae', torch_dtype=torch.float32)
        out, pad, size = [], 16, 250
        with torch.inference_mode():
            for i in range(0, x.shape[1], size):
                a, b = max(0, i - pad), min(x.shape[1], i + size + pad)
                out.append(vae.decode(x[:, a:b].transpose(1, 2)).sample[0][:, (i - a) * FRAME:(i - a + min(size, x.shape[1] - i)) * FRAME])
        sf.write(file, torch.cat(out, 1).T.numpy(), RATE, subtype='FLOAT')
    return sf.read(file)[0]


def master(work, x):
    """Holds the deep end down where it outweighs the rest, and brings all to one loudness."""
    ring = 10 * RATE  # it goes round: filters come in from the end
    x = np.concatenate([x[-ring:], x, x[:ring]])
    x = sosfilt(butter(2, 28, 'high', fs=RATE, output='sos'), x, axis=0)
    power, f = np.abs(np.fft.rfft(x.mean(1))) ** 2, np.fft.rfftfreq(len(x), 1 / RATE)
    db = -min(7, max(0, (10 * np.log10(power[f < 90].sum() / power.sum()) + 3.2) * 3.2))
    a, w = 10 ** (db / 40), 2 * np.pi * 95 / RATE
    c, q = np.cos(w), 2 * np.sqrt(a) * np.sin(w) / np.sqrt(2)
    num = [a * ((a + 1) - (a - 1) * c + q), 2 * a * ((a - 1) - (a + 1) * c), a * ((a + 1) - (a - 1) * c - q)]
    den = [(a + 1) + (a - 1) * c + q, -2 * ((a - 1) + (a + 1) * c), (a + 1) + (a - 1) * c - q]
    x = lfilter(np.array(num) / den[0], np.array(den) / den[0], x, axis=0)
    loud, done = work / 'loud.wav', work / 'done.wav'
    sf.write(loud, x / np.abs(x).max() * 0.7, RATE, subtype='FLOAT')
    said = subprocess.run(['ffmpeg', '-hide_banner', '-i', loud, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    gain = -14.5 - float(json.loads(said[said.rindex('{'):said.rindex('}') + 1])['input_i'])
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', loud, '-af', f'volume={gain}dB,alimiter=limit=0.84:attack=5:release=80:level=false', '-c:a', 'pcm_f32le', done], check=True)
    return sf.read(done)[0], ring


def cut(work, id, p, x):
    """The parts for the game, each with a little of what comes before and after."""
    x, ring = master(work, x)
    out = ROOT / 'src/music'
    out.mkdir(exist_ok=True)
    for f in out.glob(f'{id}-*.mp3'):
        f.unlink()
    size, parts = p['part'] * bar(p), length(p) // p['part']
    version = sha256(x.tobytes()).hexdigest()[:6]
    whole = []
    for i in range(parts):
        a = ring + round((i * size - SPARE) * RATE)
        n = round((SPARE + size + (LAST if i == parts - 1 else SPARE)) * RATE)
        sf.write(work / 'part.wav', x[a:a + n], RATE, subtype='FLOAT')
        file = out / f'{id}-{i:02}.{version}.mp3'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', work / 'part.wav', '-map_metadata', '-1', '-id3v2_version', '0', '-c:a', 'libmp3lame', '-b:a', '128k', '-compression_level', '0', file], check=True)
        # As long as all its frames, for browsers that leave the silence in.
        whole.append(1152 * int(subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file], capture_output=True, text=True).stdout))
    assert len(set(whole[:-1])) == 1
    return dict(id=id, name=p['name'], bpm=p['bpm'], version=version, parts=parts, seconds=size, whole=whole[0], wholeLast=whole[-1])


def write(made):
    file = ROOT / 'src/tracks.js'
    old = {t['id']: t for t in map(json.loads, re.findall(r'^  (\{.*\}),$', file.read_text(), re.M))} if file.exists() else {}
    lines = ''.join(f'  {json.dumps({**old, **made}[id])},\n' for id in TRACKS if id in {**old, **made})
    file.write_text(f"""// Written by scripts/music.py. Do not edit.
export const RATE = {RATE};
export const DELAY = {DELAY}; // samples of silence that MP3 puts first
export const SPARE = {SPARE}; // seconds each part holds of what comes before and after it
export const LAST = {LAST}; // seconds the last part goes on into the beginning
/** whole, wholeLast: how many samples all the frames of a part, and of the last one, hold. */
export const TRACKS = [
{lines}];
""")


if __name__ == '__main__':
    work = Path(sys.argv[1])
    for id in sys.argv[2:] or TRACKS:
        p = TRACKS[id]
        write({id: cut(work, id, p, sound(work, id, Maker(work, id, p).whole()))})
        print('made', id)
