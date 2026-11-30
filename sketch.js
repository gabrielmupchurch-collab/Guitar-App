let GuitarNeck;
let lowESound;
// The six strings are ordered from thickest/lowest to thinnest/highest on the screen.
const stringYs = [150, 211, 272, 333, 394, 455];
const stringWeights = [8, 6, 5, 4, 3, 2];
// Each open string's pitch is measured in semitones above the low E sample.
// Standard tuning offsets are E=0, A=5, D=10, G=15, B=19, and high E=24.
const stringPitchSemitones = [0, 5, 10, 15, 19, 24];
// Horizontal pixel positions of the nut and visible fret wires.
const fretPositions = [50, 190, 320, 435, 545, 650, 745, 840];
const rootNoteButtonY = 530;
const rootNoteButtonWidth = 50;
const rootNoteButtonHeight = 35;
const scaleButtonY = 580;
const scaleButtonWidth = 275;
const noteLabelsColors = [
  [255],
  [209,117,102],
  [235,171,122],
  [235,206,122],
  [167,235,122],
  [122,193,235],
  [180,147,230],
];
const majorScaleDegreeBySemitone = {
  11: 0,
  1: 1,
  3: 2,
  4: 3,
  6: 4,
  8: 5,
  10: 6,
};
// The active string index while dragging; -1 means no string is currently grabbed.
let grabbedString = -1;
let selectedRootNoteIndex = -1;
let selectedScaleTypeIndex = -1;
// The selected open-string and fret pitch, before applying a temporary bend.
let basePitchSemitones = 0;
// The smoothed audio playback-rate destination for the current note or bend.
let targetPlaybackRate = 1;
// Convert a horizontal click position into a fret number.
// The nut-to-first-fret space is fret 0; each space after a fret wire adds one semitone.
function fretAtX(x) {
  if (x < fretPositions[1]) {
    return 0;
  }

  for (let fretWire = 2; fretWire < fretPositions.length; fretWire++) {
    if (x < fretPositions[fretWire]) {
      return fretWire - 1;
    }
  }

  return fretPositions.length - 1;
}

async function setup() {
  createCanvas(900, 670);
  // Load the neck image before drawing, and use the low E sample as the source for every string.
  GuitarNeck = await loadImage("Images/guitar-neck.png");
  GuitarNut = await loadImage("Images/GuitarNut.PNG");
  Logo = await loadImage("Images/GuitarAppLogo.png");
  lowESound = new Audio("Audio/Low E String On Acoustic Guitar Sound Effect.mp3");
  lowESound.preload = "auto";
  // Playback-rate changes must also change pitch, rather than preserving the sample's original pitch.
  lowESound.preservesPitch = false;
  lowESound.mozPreservesPitch = false;
  lowESound.webkitPreservesPitch = false;
}
// Let user selct a root note
function mousePressed() {
  const rootNoteCellWidth = width / 12;
  for (let i = 0; i < 12; i++) {
    const x = i * rootNoteCellWidth + (rootNoteCellWidth - rootNoteButtonWidth) / 2;
    if (
      mouseX >= x &&
      mouseX <= x + rootNoteButtonWidth &&
      mouseY >= rootNoteButtonY &&
      mouseY <= rootNoteButtonY + rootNoteButtonHeight
    ) {
      selectedRootNoteIndex = i;
      return;
    }
  }

  const scaleTypes = ["Major", "Minor"];
  const scaleCellWidth = width / scaleTypes.length;
  for (let i = 0; i < scaleTypes.length; i++) {
    const x = i * scaleCellWidth + (scaleCellWidth - scaleButtonWidth) / 2;
    if (
      mouseX >= x &&
      mouseX <= x + scaleButtonWidth &&
      mouseY >= scaleButtonY &&
      mouseY <= scaleButtonY + rootNoteButtonHeight
    ) {
      selectedScaleTypeIndex = i;
      return;
    }
  }

  // Map the click to the nearest string and ignore clicks outside the strings or canvas.
  const nearestString = Math.round((mouseY - stringYs[0]) / 61);
  const isOnString =
    mouseX >= 0 &&
    mouseX <= width &&
    nearestString >= 0 &&
    nearestString < stringYs.length &&
    Math.abs(mouseY - stringYs[nearestString]) <= 30.5;

  if (!isOnString) {
    return;
  }

  // Add the fret's semitone to that string's tuning offset.
  const fret = fretAtX(mouseX);
  basePitchSemitones = stringPitchSemitones[nearestString] + fret;
  // A semitone multiplies frequency by the twelfth root of two; playback rate applies that ratio.
  targetPlaybackRate = Math.pow(2, basePitchSemitones / 12);

  // Restart the shared sample so every pluck has a clear attack at its new pitch.
  lowESound.pause();
  lowESound.currentTime = 0;
  lowESound.playbackRate = targetPlaybackRate;
  const playback = lowESound.play();
  if (playback) {
    playback.catch((error) => console.error("Could not play the guitar string sound:", error));
  }

  // Only grab the string over the fretboard, where the existing visual bend can be drawn.
  const isBetweenFrets = mouseX > fretPositions[0] && mouseX < fretPositions[fretPositions.length - 1];
  if (isBetweenFrets) {
    grabbedString = nearestString;
  }
}

function mouseReleased() {
  // Stop bending and smoothly return the pitch target to the selected fretted note.
  grabbedString = -1;
  targetPlaybackRate = Math.pow(2, basePitchSemitones / 12);
}

function draw() {
  if (grabbedString >= 0 && mouseIsPressed) {
    // Keep the dragged string within the neighboring strings, matching the visual bend limits.
    const minY = grabbedString === 0 ? stringYs[grabbedString] - 61 : stringYs[grabbedString - 1];
    const maxY = grabbedString === stringYs.length - 1
      ? stringYs[grabbedString] + 61
      : stringYs[grabbedString + 1];
    const draggedY = constrain(mouseY, minY, maxY);

    // Either direction of displacement tightens the string and raises its pitch.
    // One full string spacing of movement raises it by one semitone.
    const bendSemitones = Math.abs(stringYs[grabbedString] - draggedY) / 61;
    targetPlaybackRate = Math.pow(2, (basePitchSemitones + bendSemitones) / 12);
  }

  // Ease toward the desired playback rate so bends do not sound like abrupt pitch steps.
  if (lowESound && !lowESound.paused) {
    const smoothing = 1 - Math.exp(-deltaTime / 30);
    lowESound.playbackRate += (targetPlaybackRate - lowESound.playbackRate) * smoothing;
  }

  background(140,170,190);
  //load logo image in the top center
  image(Logo, 300,-40,300,200)

  // Rotate the vertical neck image so its frets and string paths appear horizontal.
    push(); 
    translate(width / 2, (height - 70) / 2);
    rotate(-HALF_PI); 
    imageMode(CENTER); 
    image(GuitarNeck, 0, 0,350,900,);
    image(GuitarNut, -5,-422,370,227,); 
    pop();
  // Draw every string; split the grabbed string at the pointer to visualize its bend.
    for (let i = 0; i < stringYs.length; i++) {
      strokeWeight(stringWeights[i]);
      stroke(23,25,58)
      if (mouseIsPressed && i === grabbedString) {
        // Keep the bend within the neighboring strings so it cannot cross them.
        const minY = i === 0 ? stringYs[i] - 61 : stringYs[i - 1];
        const maxY = i === stringYs.length - 1 ? stringYs[i] + 61 : stringYs[i + 1];
        const draggedY = constrain(mouseY, minY, maxY);
        line(0, stringYs[i], mouseX, draggedY);
        line(mouseX, draggedY, width, stringYs[i]);
      } else {
        line(0, stringYs[i], width, stringYs[i]);
      }
    }

  if (selectedRootNoteIndex >= 0 && selectedScaleTypeIndex === 0) {
    fill(255);
    stroke(23,25,58);
    strokeWeight(2);
    const majorScaleIntervals = [-11,-9,-8,-6,-4,-2,-1, 1, 3, 4, 6, 8, 10, 11, 13, 15, 16, 18, 20, 22, 23, 25, 27, 28, 30];
    for (const row of [
      { y: 151, fretOffset: 0 },
      { y: 212, fretOffset: -5 },
      { y: 274, fretOffset: -10 },
      { y: 335, fretOffset: -15 },
      { y: 396, fretOffset: -19 },
      { y: 458, fretOffset: -24 },
    ]) {
      for (const interval of majorScaleIntervals) {
        const fretPositionIndex = interval + selectedRootNoteIndex + row.fretOffset;
        if (fretPositionIndex < 0 || fretPositionIndex + 1 >= fretPositions.length) {
          continue;
        }
        const intervalCenterX =
          (fretPositions[fretPositionIndex] + fretPositions[fretPositionIndex + 1]) / 2;
        const semitone = (interval % 12 + 12) % 12;
        fill(...noteLabelsColors[majorScaleDegreeBySemitone[semitone]]);
        ellipse(intervalCenterX, row.y, 20, 20);
      }
    }
  }

  if (selectedRootNoteIndex >= 0 && selectedScaleTypeIndex === 1) {
    fill(255);
    stroke(23,25,58);
    strokeWeight(2);
    const minorScaleIntervals = [-13,-11,-10,-8,-6,-4,-3,-1,1,2,4,6,8,9,11,13,14,16,18,20,21,23,25,26,28];
    for (const row of [
      { y: 151, fretOffset: 0 },
      { y: 212, fretOffset: -5 },
      { y: 274, fretOffset: -10 },
      { y: 335, fretOffset: -15 },
      { y: 396, fretOffset: -19 },
      { y: 458, fretOffset: -24 },
    ]) {
      for (const interval of minorScaleIntervals) {
        const fretPositionIndex = interval + selectedRootNoteIndex + row.fretOffset;
        if (fretPositionIndex < 0 || fretPositionIndex + 1 >= fretPositions.length) {
          continue;
        }
        const intervalCenterX =
          (fretPositions[fretPositionIndex] + fretPositions[fretPositionIndex + 1]) / 2;
        const semitone = (interval % 12 + 12) % 12;
        fill(255);
        ellipse(intervalCenterX, row.y, 20, 20);
      }
    }
  }


  // draw scale selection header
  noStroke();
  fill(255);
  const scaleLabelWidth = 150;
  const scaleLabelHeight = 32;
  rect(
    (width - scaleLabelWidth) / 2,
    483,
    scaleLabelWidth,
    scaleLabelHeight,
    8
  );
  fill(23,25,58);
  textSize(16);
  textAlign(CENTER, CENTER);
  text("Select Scale:", width / 2, 500);
  // draw root note selection buttons
  fill(255);
  const rectangleHeight = rootNoteButtonHeight;
  const cellWidth = width / 12;
  const rootNotes = ["E", "F", "F#", "G", "G#", "A", "A#", "B", "C", "C#", "D", "D#"];
  textSize(16);
  textAlign(CENTER, CENTER);
  for (let i = 0; i < 12; i++) {
    const x = i * cellWidth + (cellWidth - rootNoteButtonWidth) / 2;
    rect(x, rootNoteButtonY, rootNoteButtonWidth, rectangleHeight, 8);
    fill(156,69,50);
    text(rootNotes[i], x + rootNoteButtonWidth / 2, rootNoteButtonY + rectangleHeight / 2);
    fill(255);
    if (i === selectedRootNoteIndex) {
      noFill();
      stroke(23,25,58);
      strokeWeight(3);
      rect(x, rootNoteButtonY, rootNoteButtonWidth, rectangleHeight, 8);
      noStroke();
      fill(255);
    }
  }
  //draw scale type selection buttons
  const scaleTypes = ["Major", "Minor"];
  const scaleCellWidth = width / scaleTypes.length;
  for (let i = 0; i < scaleTypes.length; i++) {
    const x = i * scaleCellWidth + (scaleCellWidth - scaleButtonWidth) / 2;
    rect(x, scaleButtonY, scaleButtonWidth, rectangleHeight, 8);
    fill(156,69,50);
    text(scaleTypes[i], x + scaleButtonWidth / 2, scaleButtonY + rectangleHeight / 2);
    fill(255);
    if (i === selectedScaleTypeIndex) {
      noFill();
      stroke(23,25,58);
      strokeWeight(3);
      rect(x, scaleButtonY, scaleButtonWidth, rectangleHeight, 8);
      noStroke();
      fill(255);
    }
  }

  // Draw key for color coded notes
  const noteLabelsTypes = ["Tonic", "Supertonic", "Mediant", "Subdominant", "Dominant", "Submediant", "Subtonic"];
  const noteLabelsCellWidth = width / noteLabelsColors.length;
  const noteLabelsButtonWidth = 100;
  for (let i = 0; i < noteLabelsColors.length; i++) {
    const x = i * noteLabelsCellWidth + (noteLabelsCellWidth - noteLabelsButtonWidth) / 2;
    fill(...noteLabelsColors[i]);
    rect(x, 630, noteLabelsButtonWidth, 15, 8);
    fill(23,25,58);
    textSize(10);
    text(noteLabelsTypes[i], x + noteLabelsButtonWidth / 2, 630 + 15 / 2);
  }
  // Show mouse coords so we can see where to put things while we code
  noStroke();
  fill(255);
  textSize(16);
  textAlign(LEFT, BASELINE);
  text(`x: {Math.round(mouseX)}, y: ${Math.round(mouseY)}`, 12, 24);
}