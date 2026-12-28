import * as React from "react"
import classNames from "classnames"
import {parseNote, noteStaffOffset} from "st/music"

import * as types from "prop-types"
import styles from "st/components/staff.module.css"

// accidentals closer than this many staff rows (less than a seventh) collide
const ACCIDENTAL_CLEARANCE = 6
const ACCIDENTAL_COLUMN_WIDTH = 24 // px
const GROUP_OFFSET_WIDTH = 30 // px, matches .group_offset in staff.module.css

export default class WholeNotes extends React.PureComponent {
  static propTypes = {
    notes: types.array.isRequired,
    keySignature: types.object.isRequired,
    upperRow: types.number,
    lowerRow: types.number,
    pixelsPerBeat: types.number,
    offsetLeft: types.number,
    // noteClasses, staticNoteClasses
  }

  render() {
    let notesByColumn = this.getNotesByColumn()
    let accidentalColumns = this.getAccidentalColumns(notesByColumn)

    let out = this.props.notes.map((n, idx) =>
      this.renderNote(n, idx, accidentalColumns))

    if (out.length) {
      return out
    }

    return null
  }

  // the written name of a note and the symbol it needs
  spellNote(note) {
    let key = this.props.keySignature
    let noteName = this.props.spelled ? note.note : key.enharmonic(note.note)

    let accidentals = key.accidentalsForNote(noteName)
    if (note.restore && accidentals === null) {
      // sharps count up, flats count down, neither gives a natural
      accidentals = noteName.split("#").length - noteName.split("b").length
    }

    return [noteName, accidentals]
  }

  // stack each chord's accidentals, top down, into the nearest column with room
  getAccidentalColumns(notesByColumn) {
    let out = {}

    Object.values(notesByColumn).forEach(chord => {
      let marked = chord
        .map(note => {
          let [noteName, accidentals] = this.spellNote(note)
          return { note, accidentals, row: noteStaffOffset(noteName) }
        })
        .filter(m => m.accidentals !== null)
        .sort((a, b) => b.row - a.row)

      let lowestRows = [] // lowest row used so far in each column

      marked.forEach(({ note, row }) => {
        let i = 0
        while (i < lowestRows.length && lowestRows[i] - row < ACCIDENTAL_CLEARANCE) {
          i++
        }

        lowestRows[i] = row
        out[note.id] = i
      })
    })

    return out
  }

  // used to offset notes when they are stacked
  getNotesByColumn() {
    let notesByColumn = {}

    this.props.notes.forEach(n => {
      let column = n.getStart().toString()

      if (!notesByColumn[column]) {
        notesByColumn[column] = [n]
      } else {
        notesByColumn[column].push(n)
      }
    })

    return notesByColumn
  }

  renderNote(note, idx, accidentalColumns) {
    const props = this.props
    let key = props.keySignature

    let [noteName, accidentals] = this.spellNote(note)

    let pitch = parseNote(noteName)
    let row = noteStaffOffset(noteName)

    let fromTop = props.upperRow - row;
    let offsetLeft = props.offsetLeft || 0
    let left = offsetLeft + note.getStart() * this.props.pixelsPerBeat

    let style = {
      top: `${Math.floor(fromTop * 25/2)}%`,
      left: `${left}px`
    }

    let outside = row > props.upperRow || row < props.lowerRow
    let noteClasses = null
    if (props.noteClasses) {
      noteClasses = props.noteClasses[note.id]
    }

    let classes = classNames(styles.note, styles.whole_note, {
      [styles.is_flat]: accidentals < 0,
      [styles.is_sharp]: accidentals > 0,
      [styles.is_natural]: accidentals == 0,
      [styles.outside]: outside,
    }, noteClasses, props.staticNoteClasses)

    let parts = [
      <img key="head" className={styles.primary} src="/static/svg/noteheads.s0.svg" />
    ]

    // indexed by number of halfsteps: [image, style class]
    const symbols = {
      "-2": ["doubleflat", styles.double_flat],
      "-1": ["flat", styles.flat],
      "0": ["natural", styles.natural],
      "1": ["sharp", styles.sharp],
      "2": ["doublesharp", styles.double_sharp],
    }

    if (accidentals !== null) {
      let [image, symbolClass] = symbols[accidentals]

      // step left past nearer accidentals, and past the note's own sideways offset
      let shift = accidentalColumns[note.id] * ACCIDENTAL_COLUMN_WIDTH
      if (noteClasses && noteClasses.includes(styles.group_offset)) {
        shift += GROUP_OFFSET_WIDTH
      }

      parts.push(<img
        key="accidental"
        className={classNames(styles.accidental, symbolClass)}
        style={{ right: `calc(110% + ${shift}px)` }}
        src={`/static/svg/${image}.svg`} />)
    }

    return <div
      key={`note-${idx}`}
      style={style}
      data-note={note.note}
      data-midi-note={pitch}
      className={classes}
      >{parts}</div>
  }
}
