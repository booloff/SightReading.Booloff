
import NoteList from "st/note_list"

export const MIDDLE_C_PITCH = 60
export const OCTAVE_SIZE = 12

export const OFFSETS = {
  [0]: "C",
  [2]: "D",
  [4]: "E",
  [5]: "F",
  [7]: "G",
  [9]: "A",
  [11]: "B",

  "C": 0,
  "D": 2,
  "E": 4,
  "F": 5,
  "G": 7,
  "A": 9,
  "B": 11
}

export const LETTER_OFFSETS = {
  [0]: 0,
  [2]: 1,
  [4]: 2,
  [5]: 3,
  [7]: 4,
  [9]: 5,
  [11]: 6
}

export const NOTE_NAME_OFFSETS = {
  "C": 0,
  "D": 1,
  "E": 2,
  "F": 3,
  "G": 4,
  "A": 5,
  "B": 6,
}

// label only: internal "C5" is shown as "C4" (scientific pitch notation)
export function displayNote(name) {
  return name.replace(/\d+$/, octave => octave - 1)
}

export function noteName(pitch, sharpen=true) {
  let octave = Math.floor(pitch / OCTAVE_SIZE)
  let offset = pitch - octave * OCTAVE_SIZE

  let name = OFFSETS[offset]
  if (!name) {
    if (sharpen) {
      name = OFFSETS[offset - 1] + "#"
    } else {
      name = OFFSETS[offset + 1] + "b"
    }
  }

  return `${name}${octave}`;
}


// halfsteps added by an accidental: "##" is 2, "bb" is -2
const ACCIDENTAL_VALUES = { "#": 1, "##": 2, "b": -1, "bb": -2 }

function parseNoteAccidentals(note) {
  let [, , accidental] = note.match(/^([A-G])(##|#|bb|b)?/);
  return ACCIDENTAL_VALUES[accidental] || 0
}

// get the octave independent offset in halfsteps (from C), used for comparison
function parseNoteOffset(note) {
  let [, letter] = note.match(/^([A-G])/);

  if (OFFSETS[letter] == undefined) {
    throw `invalid note letter: ${letter}`
  }

  let n = OFFSETS[letter] + parseNoteAccidentals(note);
  return (n + 12) % 12; // wrap around for Cb and B#
}

// converts note name to MIDI pitch integer
export function parseNote(note) {
  const parsed = note.match(/^([A-G])(##|#|bb|b)?(\d+)$/)

  if (!parsed) {
    throw new Error(`parseNote: invalid note format '${note}'`)
  }

  let [, letter, accidental, octave] = parsed

  if (OFFSETS[letter] == undefined) {
    throw `invalid note letter: ${letter}`
  }

  let n = OFFSETS[letter] + parseInt(octave, 10) * OCTAVE_SIZE;

  n += ACCIDENTAL_VALUES[accidental] || 0

  return n;
}

export function noteStaffOffset(note) {
  let [_, name, octave] = note.match(/([A-G])[#b]*(\d+)/)
  if (!name) { throw "Invalid note" }
  return +octave * 7 + NOTE_NAME_OFFSETS[name]
}

// octaveless note comparison
export function notesSame(a, b) {
  return parseNoteOffset(a) == parseNoteOffset(b)
}

export function addInterval(note, halfSteps) {
  return noteName(parseNote(note) + halfSteps);
}


// returns 0 if notes are same
// returns < 0 if a < b
// returns > 0 if a > b
export function compareNotes(a, b) {
  a = parseNote(a);
  b = parseNote(b);
  return a - b;
}

export function notesLessThan(a, b) {
  return compareNotes(a,b) < 0;
}

export function notesGreaterThan(a, b) {
  return compareNotes(a,b) > 0;
}

export class KeySignature {
  static FIFTHS = [
    "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#", "E#", "B#", "Abb", "Ebb", "Bbb", "Fb", "Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F"
  ]

  static FIFTHS_TRUNCATED = [
    "F", "C", "G", "D", "A", "E", "B"
  ]

  // excludes the chromatic option
  static allKeySignatures() {
    return [
      // keys beyond 7 need double sharp/flat support before they can be added
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11
    ].map(key => new KeySignature(key))
  }

  static forCount(count) {
    if (!this.cache) {
      this.cache = this.allKeySignatures()
    }

    for (let key of this.cache) {
      if (key.count == count) {
        return key
      }
    }
  }

  // count: the number of accidentals in the key
  constructor(count) {
    this.count = count;
  }

  getCount() {
    return this.count
  }

  isChromatic() {
    false
  }

  isSharp() {
    return this.count > 0
  }

  isFlat() {
    return this.count < 0
  }

  name() {
    // .at() counts from the end for negative (flat) counts
    return KeySignature.FIFTHS.at(this.count)
  }

  toString() {
    return this.name()
  }

  // the default scale root for building scales from key signature
  scaleRoot() {
    // Cb major uses the same piano keys as B; enharmonic() writes the flats
    if (this.count == -7) return "B"
    return this.name()
  }

  // the scale used on the random note generator
  defaultScale() {
    return new MajorScale(this, ...arguments);
  }

  // convert note to enharmonic equivalent that fits into this key signature
  // TODO: this might have to be done at the scale level
  enharmonic(note) {
    // respell naturals the key writes differently: Cb, Fb, E#, B#
    if (this.count != 0 && /^[A-G]\d+$/.test(note)) {
      const pitch = parseNote(note)
      const octave = parseInt(note.slice(1), 10)
      const sign = this.isSharp() ? "#" : "b"
      for (const modified of this.accidentalNotes()) {
        for (const o of [octave - 1, octave, octave + 1]) {
          const spelled = `${modified[0]}${sign.repeat(modified.length)}${o}`
          if (parseNote(spelled) == pitch) return spelled
        }
      }
    }
    if (this.isFlat()) {
      if (note.indexOf("#") != -1) {
        return noteName(parseNote(note), false)
      }
    }

    if (this.isSharp()) {
      if (note.indexOf("b") != -1) {
        return noteName(parseNote(note), true)
      }
    }

    return note
  }

  // which notes have accidentals in this key, doubled letters ("FF", "BB")
  // mean a double sharp or double flat
  accidentalNotes() {
    let order = [...KeySignature.FIFTHS_TRUNCATED]
    if (this.count < 0) {
      order.reverse()
    }

    let notes = []

    for (let i = 0; i < Math.abs(this.count); i++) {
      let letter = order[i % order.length]
      let found = notes.findIndex(n => n[0] == letter)

      if (found == -1) {
        notes.push(letter)
      } else {
        // move it to the end, doubled
        let [existing] = notes.splice(found, 1)
        notes.push(existing + letter)
      }
    }

    return notes
  }

  // key note -> raw note
  // works with octavless notes as well
  // notes with accidentals are passed through unchanged
  unconvertNote(note) {
    if (this.count == 0) {
      return note
    }

    if (typeof note == "number") {
      note = noteName(note)
    }

    let [_, name, octave] = note.match(/^([A-G])(\d+)?/)

    if (!name) {
      throw "can't unconvert note with accidental"
    }

    for (let modifiedNote of this.accidentalNotes()) {
      if (modifiedNote[0] == name) {
        let sign = this.isSharp() ? "#" : "b"
        return `${name}${sign.repeat(modifiedNote.length)}${octave}`
      }
    }

    return note
  }

  // how many accidentals should display on note for this key
  // null: nothing
  // 0: a natural
  // 1: a sharp
  // -1: a flat
  // 2: double sharp, etc.
  accidentalsForNote(note) {
    if (typeof note == "number") {
      note = noteName(note)
    }

    let [_, name, accidental] = note.match(/^([A-G])(##|#|bb|b)?/)
    let noteValue = ACCIDENTAL_VALUES[accidental] || 0

    // what the key signature already applies to this letter
    let keyValue = 0
    let modified = this.accidentalNotes().find(n => n[0] == name)
    if (modified) {
      keyValue = this.isSharp() ? modified.length : -modified.length
    }

    if (noteValue == keyValue) {
      return null
    }

    return noteValue
  }

  // the notes to give accidentals to within the range [min, max], the returned
  // notes will not be sharp or flat
  notesInRange(min, max) {
    if (this.count == 0) {
      return []
    }

    if (typeof max == "string") {
      max = parseNote(max)
    }

    if (typeof min == "string") {
      min = parseNote(min)
    }

    let octave = 5; // TODO: pick something close to min/max
    let notes = null

    if (this.count > 0) {
      let count = this.count
      notes = [parseNote(`F${octave}`)]
      while (count > 1) {
        count -= 1;
        notes.push(notes[notes.length - 1] + 7)
      }
    }

    if (this.count < 0) {
      let count = -1 * this.count
      notes = [parseNote(`B${octave}`)]
      while (count > 1) {
        count -= 1
        notes.push(notes[notes.length - 1] - 7)
      }
    }

    let placed = notes.map(function(n) {
      while (n <= min) {
        n += 12;
      }

      while (n > max) {
        n -= 12;
      }

      return noteName(n);
    });

    // draw each letter once, in the same order as accidentalNotes()
    let sign = this.isSharp() ? "##" : "bb"
    return this.accidentalNotes().map(entry => {
      let note = placed.find(n => n[0] == entry[0])
      return entry.length == 2 ? note.replace(entry[0], entry[0] + sign) : note
    })

  }

}

export class ChromaticKeySignature extends KeySignature {
  constructor() {
    super(0) // render as c major
  }

  isChromatic() {
    return true
  }

  name() {
    return "Chromatic"
  }

  scaleRoot() {
    return "C"
  }

  defaultScale() {
    return new ChromaticScale(this, ...arguments);
  }
}

export class Scale {
  constructor(root) {
    if (root instanceof KeySignature) {
      root = root.scaleRoot()
    }

    if (!root.match(/^[A-G](##|#|bb|b)?$/)) {
      throw "scale root not properly formed: " + root
    }

    this.root = root
  }

  getFullRange() {
    return this.getRange(0, (this.steps.length + 1) * 8);
  }

  getLooseRange(min, max) {
    return this.getFullRange().filterByRange(min, max);
  }

  getRange(octave, count=this.steps.length+1, offset=0) {
    let current = parseNote(`${this.root}${octave}`)
    let isFlat = this.isFlat()
    let range = new NoteList

    let k = 0;

    while (offset < 0) {
      k--
      if (k < 0) {
        k += this.steps.length
      }

      current -= this.steps[k % this.steps.length]
      offset++
    }

    for (let i = 0; i < count + offset; i++) {
      if (i >= offset) {
        range.push(noteName(current, this.chromatic || !isFlat))
      }

      current += this.steps[k++ % this.steps.length]
    }

    return range;
  }

  isFlat() {
    let idx = KeySignature.FIFTHS.indexOf(this.root)

    if (idx == -1) {
      // the root is sharp
      let letter = this.root.charCodeAt(0) + 1

      if (letter > 71) {
        letter -= 5
      }

      let realRoot = String.fromCharCode(letter) + "#"
      idx = KeySignature.FIFTHS.indexOf(realRoot)
    }

    if (this.minor) {
      idx -= 3
      if (idx < 0) {
        idx += KeySignature.FIFTHS.length
      }
    }

    // 0-12 are sharp keys (C through B#), 13 onward are flat keys
    return idx < 0 || idx > 12
  }

  containsNote(note) {
    let pitch = parseNoteOffset(note)
    let rootPitch = parseNoteOffset(this.root)

    // move note within an octave of root
    while (pitch < rootPitch) {
      pitch += OCTAVE_SIZE
    }

    while (pitch >= rootPitch + OCTAVE_SIZE) {
      pitch -= OCTAVE_SIZE
    }

    let currentPitch = rootPitch
    let i = 0

    // keep incrementing until we hit it, or pass it
    while (currentPitch <= pitch) {
      if (currentPitch == pitch) {
        return true
      }
      currentPitch += this.steps[i % this.steps.length]
      i++
    }

    return false
  }

  // degrees are 1 indexed
  degreeToName(degree) {
    // truncat to reasonable range
    degree = (degree - 1) % this.steps.length + 1

    let range = this.getRange(0, degree)
    let note = range[range.length - 1]
    let m = note.match(/^[^\d]+/)
    return m[0]
  }

  // degrees are 1 indexed
  getDegree(note) {
    let pitch = parseNoteOffset(note)
    let rootPitch = parseNoteOffset(this.root)

    // move note within an octave of root
    while (pitch < rootPitch) {
      pitch += OCTAVE_SIZE
    }

    while (pitch >= rootPitch + OCTAVE_SIZE) {
      pitch -= OCTAVE_SIZE
    }

    let degree = 1
    let currentPitch = rootPitch

    if (currentPitch == pitch) {
      return degree
    }

    for (let offset of this.steps) {
      currentPitch += offset
      degree += 1

      if (currentPitch == pitch) {
        return degree
      }

      if (currentPitch > pitch) {
        break
      }
    }

    throw new Error(`${note} is not in scale ${this.root}`)
  }

  // degree is one index
  // new MajorScale().buildChordSteps(1, 2) -> major chord
  buildChordSteps(degree, count) {
    let idx = degree - 1
    let out = []

    while (count > 0) {
      let stride = 2
      let step = 0

      while (stride > 0) {
        step += this.steps[idx % this.steps.length]
        idx++
        stride--
      }

      out.push(step)
      count--
    }

    return out
  }


  // all chords with count notes
  allChords(noteCount=3) {
    let out = []
    for (let i = 0; i < this.steps.length; i++) {
      let degree = i + 1
      let root = this.degreeToName(degree)
      let steps = this.buildChordSteps(degree, noteCount - 1)
      out.push(new Chord(root, steps))
    }

    return out
  }
}

export class MajorScale extends Scale {
  constructor(root) {
    super(root)
    this.steps = [2, 2, 1, 2, 2, 2, 1]
  }
}

// natural minor
export class MinorScale extends Scale {
  minor = true
  constructor(root) {
    super(root)
    this.steps = [2, 1, 2, 2, 1, 2, 2]
  }
}

export class HarmonicMinorScale extends Scale {
  minor = true
  constructor(root) {
    super(root)
    this.steps = [2, 1, 2, 2, 1, 3, 1]
  }
}

export class AscendingMelodicMinorScale extends Scale {
  minor = true
  constructor(root) {
    super(root)
    this.steps = [2, 1, 2, 2, 2, 2, 1]
  }
}

export class MajorBluesScale extends Scale {
  constructor(root) {
    super(root)
    //  C, D, D♯/E♭, E, G, A
    this.steps = [2, 1, 1, 3, 2, 3]
  }
}

export class MinorBluesScale extends Scale {
  minor = true
  constructor(root) {
    super(root)
    // C, D♯/E♭, F, F♯/G♭, G, B♭
    this.steps = [3, 2, 1, 1, 3, 2]
  }
}

export class ChromaticScale extends Scale {
  chromatic = true

  constructor(root) {
    super(root)
    this.steps = [1,1,1,1,1,1,1,1,1,1,1,1]
  }
}

export class Chord extends Scale {
  static SHAPES = {
    "M": [4, 3],
    "m": [3, 4],

    "dim": [3,3], // diminished
    "dimM7": [3,3,5],
    "dim7": [3,3,3],

    "aug": [4, 4],
    "augM7": [4,4,3],

    "M6": [4, 3, 2],
    "m6": [3, 4, 2],

    "M7": [4, 3, 4],
    "7": [4, 3, 3],
    "m7": [3, 4, 3],
    "m7b5": [3, 3, 4],
    "mM7": [3,4,4],

    // exotic
    "Q": [5, 5], // quartal
    "Qb4": [4, 5],
  }

  // Chord.notes("C5", "M", 1) -> first inversion C major chord
  static notes(note, chordName, inversion=0, notesCount=0) {
    let [, root, octave] = note.match(/^([^\d]+)(\d+)$/);
    octave = +octave

    let intervals = Chord.SHAPES[chordName]

    if (notesCount == 0) {
      notesCount = intervals.length + 1
    }

    return new Chord(root, intervals).getRange(octave, notesCount, inversion)
  }

  constructor(root, intervals) {
    super(root)

    if (typeof(intervals) == "string") {
      intervals = Chord.SHAPES[intervals]
    }

    if (!intervals) {
      throw new Error("Missing intervals for chord")
    }

    this.steps = [...intervals]

    // add wrapping interval to get back to octave
    let sum = 0
    for (let i of this.steps) {
      sum += i
    }

    let rest = -sum
    while (rest < 0) {
      rest += OCTAVE_SIZE
    }

    this.steps.push(rest)
  }

  // is major or dom7 chord
  isDominant() {
    let shapeName = this.chordShapeName()
    if (shapeName == "M" || shapeName == "7") {
      return true
    }

    return false
  }

  // can point to a chord that's a 4th below (third above)
  // the target chord can either be major or minor (2,3,5,6) in new key
  getSecondaryDominantTargets(noteCount=3) {
    if (!this.isDominant()) {
      throw new Error(`chord is not dominant to begin with: ${this.chordShapeName()}`)
    }

    // new root is 5 halfsteps above the current (or 7 below)
    let [_, newRoot] = noteName(parseNote(`${this.root}5`) + 5).match(/^([^\d]+)(\d+)$/)

    // triads
    if (noteCount == 3) {
      return ["M", "m"].map(quality => new Chord(newRoot, quality))
    }

    // sevenths
    if (noteCount == 4) {
      return ["M7", "m7"].map(quality => new Chord(newRoot, quality))
    }

    throw new Error(`don't know how to get secondary dominant for note count: ${noteCount}`)
  }

  chordShapeName() {
    for (let shape in Chord.SHAPES) {
      let intervals = Chord.SHAPES[shape]
      if (this.steps.length - 1 != intervals.length) {
        continue
      }

      let match = true
      for (let k = 0; k < intervals.length; k++) {
        if (intervals[k] != this.steps[k]) {
          match = false
          break
        }
      }

      if (match) {
        return shape
      }
    }
  }

  // do all the notes fit this chord
  containsNotes(notes) {
    if (!notes.length) {
      return false
    }

    for (let note of notes) {
      if (!this.containsNote(note)) {
        return false
      }
    }

    return true
  }

  // how many notes do the two chords share
  countSharedNotes(otherChord) {
    let myNotes = this.getRange(5, this.steps.length)
    let theirNotes = otherChord.getRange(5, this.steps.length)
    let count = 0

    let noteNames = {}
    let normalizeNote = (note) => note.replace(/\d+$/, "")

    for (let note of myNotes) {
      noteNames[normalizeNote(note)] = true
    }

    for (let note of theirNotes) {
      note = normalizeNote(note)
      if (noteNames[note]) {
        count += 1
      }

      delete noteNames[note]
    }

    return count
  }

  toString() {
    let name = this.chordShapeName()
    if (!name) {
      console.warn("don't know name of chord", this.root, this.steps, this.getRange(5, 3))
    }

    if (name == "M") { name = "" }
    return `${this.root}${name}`
  }
}

export class Staff {
  static forName(name) {
    if (!this.cache) {
      this.cache = Object.fromEntries(this.allStaves().map(s => [s.name, s]))
    }

    return this.cache[name]
  }

  static allStaves() {
    return [
      new Staff("treble", "E5", "F6", "G5"),
      new Staff("bass", "G3", "A4", "F4")
      // TODO: alto, middle C center
    ]
  }

  // upper and lower note are the notes for the lines on the top and bottom
  constructor(name, lowerNote, upperNote, clefNote) {
    this.name = name
    this.lowerNote = lowerNote
    this.upperNote = upperNote
    this.clefNote = clefNote
  }

  // F, G, etc
  clefName() {
    let [, letter] = this.clefNote.match(/^([A-G])/);
    return letter;
  }

  range() {
    return [this.lowerNote, this.upperNote]
  }

  // applies the key signature to the staff lines
  rangeForKeySignature(keySignature) {
    return [this.lowerNote, this.upperNote]
  }

  noteDistance(note, keySignature=null) {
  }
}

// chance per note for each slider position
const JAZZ_CHANCE = [0, 0.05, 0.1, 0.2]
const JAZZ_ACCIDENTALS = { [-2]: "bb", [-1]: "b", [0]: "", [1]: "#", [2]: "##" }

// randomly raise or lower notes a halfstep, keeping the letter name
export function jazzNotes(notes, level=0) {
  let out = [...notes]

  out.forEach((note, i) => {
    if (Math.random() >= (JAZZ_CHANCE[level] || 0)) return

    let [, letter, , octave] = note.match(/^([A-G])(##|#|bb|b)?(\d+)$/)
    let value = parseNoteAccidentals(note)
    let steps = Math.random() < 0.5 ? [1, -1] : [-1, 1]

    for (let step of steps) {
      if (Math.abs(value + step) > 2) continue // no triple sharps or flats

      let shifted = `${letter}${JAZZ_ACCIDENTALS[value + step]}${octave}`
      // two notes on one piano key could never be matched
      if (out.some((other, k) => k != i && parseNote(other) == parseNote(shifted))) continue

      out[i] = shifted
      break
    }
  })

  return out
}

