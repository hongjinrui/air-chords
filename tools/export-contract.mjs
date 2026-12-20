import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHORDS, DEFAULT_SLOTS } from '../dist/gestures.js';
import { METERS, PATTERNS } from '../dist/rhythms.js';
import { KEYBOARD_BINDINGS, GESTURE_BINDINGS } from '../dist/input-modes.js';
import { TECHNIQUES, BASES, FRETS, BASS_KEYS, MOVING, TUNINGS } from '../dist/instrument.js';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const contract = {
  format: 'air-chords-gesture-score',
  version: 1,
  appVersion: '1.0.0',
  defaultSlots: DEFAULT_SLOTS,
  chordSlots: {
    count: 6,
    unique: true,
    field: 'chordSlots',
    meaning: 'per-song slots; defaults to C Dm Em F G Am',
  },
  transpose: { field: 'transpose', semitones: [-12, 12], shapesUnchanged: true },
  bpmRange: [40, 160],
  maxBars: 256,
  chords: CHORDS.map((c) => ({
    name: c.name,
    gesture: DEFAULT_SLOTS.includes(c.name) ? DEFAULT_SLOTS.indexOf(c.name) + 1 : null,
    frets: c.frets,
    bassString: 6 - c.frets.findIndex((f) => f >= 0),
  })),
  meters: METERS,
  patterns: PATTERNS,
  actions: ['down', 'up', 'cut', 'chuck', 'body', 'pluck', 'rest'],
  keys: KEYBOARD_BINDINGS,
  gestures: GESTURE_BINDINGS,
  inputModes: ['gesture', 'keyboard'],
  gesturePluck: {
    thumb: 'current chord bass',
    index: 3,
    middle: 2,
    ring: 1,
    simultaneous: true,
    screenPositionIndependent: true,
    automaticPreparation: true,
  },
  lyrics: {
    vocalMode: ['vocal', 'instrumental'],
    sources: ['user-provided', 'public-domain', 'licensed', 'original'],
    alignment: 'phrase',
    maxCues: 512,
    maxTextLength: 300,
    cueIndices: 'zero-based bar and step; end excluded',
  },
  gameplay: {
    direction: 'left-to-right',
    difficulties: ['wait', 'easy', 'score'],
    parts: ['chords', 'tab'],
    countIn: 'one measure for timed practice',
    tabJudges: ['string', 'fret', 'timing'],
    judges: ['timing', 'chord', 'action', 'string', 'palmMute'],
    inputModeLockedDuringRun: true,
  },
};
contract.grid = {
  field: 'grid',
  values: [1, 2],
  meaning:
    '2 doubles the eighth-note grid. Custom changes, notes, lyrics and actions use the finer indices. Built-in patterns scale automatically.',
};
contract.tab = {
  field: 'bars[].tab',
  standardTuning: TUNINGS['标准 E'],
  strings: [1, 6],
  frets: [0, 24],
  bases: BASES,
  techniques: TECHNIQUES,
  requiresTo: MOVING,
  durationSteps: [1, 32],
  velocity: [0.1, 1],
  keySlots: FRETS,
  stringKeys: BASS_KEYS,
  positionKeys: ['Z', 'X', 'C', 'V'],
  gesture:
    '左手 1–6 为区内品位，握拳空弦，单竖拇指半秒循环切区。右手食中无名指为 321 弦，拇指拨 5 弦，选音手掌心内移为 4，外移为 6。',
};
const json = JSON.stringify(contract, null, 2) + '\n';
fs.writeFileSync(path.join(root, 'dist/score-contract.json'), json);
const skill = path.join(root, 'skills/air-chords-score/assets');
if (fs.existsSync(skill)) fs.writeFileSync(path.join(skill, 'score-contract.json'), json);
console.log('Exported score contract version 1 for Air Chords 1.0.0');
