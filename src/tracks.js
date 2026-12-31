// Written by scripts/music.py. Do not edit.
export const RATE = 48000;
export const DELAY = 1105; // samples of silence that MP3 puts first
export const SPARE = 0.1; // seconds each part holds of what comes before and after it
export const LAST = 5; // seconds the last part goes on into the beginning
/** whole, wholeLast: how many samples all the frames of a part, and of the last one, hold. */
export const TRACKS = [
  {"id": "afterhours", "name": "After hours", "bpm": 140, "version": "6eefd7", "parts": 25, "seconds": 24.0, "whole": 1163520, "wholeLast": 1398528},
  {"id": "undertow", "name": "Undertow", "bpm": 128, "version": "56a7a2", "parts": 32, "seconds": 18.75, "whole": 911232, "wholeLast": 1146240},
  {"id": "lowtide", "name": "Low tide", "bpm": 80, "version": "aa2b3c", "parts": 25, "seconds": 24.0, "whole": 1163520, "wholeLast": 1398528},
  {"id": "orbit", "name": "Slow orbit", "bpm": 120, "version": "d9691d", "parts": 38, "seconds": 16.0, "whole": 778752, "wholeLast": 1014912},
];
