/*!
 * Phaser AE kernel (https://phaser.io)
 * Required Notice: Copyright (c) 2026 Phaser Studio Inc. (https://phaser.io)
 * Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0),
 * with an additional permission to make and sell games: see LICENSE.md in the kernel's folder.
 */
// The three 3D drag conventions, with the sign decided once, here.
//
// A drag that turns a camera the wrong way is invisible to every automated check: it type-checks, runs, renders and
// passes its tests, and only a hand on the mouse notices. So rigs take the sign from these functions instead of
// deciding it again, and the tests (test/controls3d.test.ts) pin the OBSERVABLE behaviour ("after dragging right, the
// eye has moved to the camera's left") rather than the sign, which would pass just as happily if it were backwards.
//
// The three are not the same:
//
//   ORBIT (a camera circling a subject — three.js OrbitControls, Blender, the Unity scene view)
//       is GRAB-AND-DRAG on the WORLD. Drag right and the scene appears to rotate right, which means the camera
//       itself orbits LEFT. Your hand and the camera move in opposite directions.
//
//   LOOK (first person — three.js PointerLockControls, every FPS)
//       is DIRECT. Drag right and the view turns right. Your hand and the camera move the same way.
//
//   SPIN (a model on a turntable, an inspect view)
//       is GRAB-AND-DRAG on the OBJECT. Drag right and the object turns right. Your hand and the OBJECT move the
//       same way — the same visible result as ORBIT, reached by turning a different thing, which is why the two get
//       confused.
//
// In this engine's yaw convention (`forward()` in maths3d, where increasing yaw turns RIGHT) all three come out as
// `yaw += dx`. That is a coincidence of the convention, not a reason to merge them: they differ in pitch (its scale,
// the option to invert it) and in what the rig turns, and a change of yaw handedness would need three answers again.

/** A frame's drag, in screen pixels. `dy` is positive DOWNWARD, as screens are. */
export interface DragDelta {
    /** Pixels moved right. */ dx: number;
    /** Pixels moved down. */ dy: number;
}
/** How much a control turned this frame, in radians. */
export interface TurnDelta {
    /** Yaw change, radians. */ dYaw: number;
    /** Pitch change, radians. */ dPitch: number;
}

/**
 * ORBIT — a camera circling a subject. Grab-and-drag on the WORLD: the scene follows your hand, so the
 * camera travels the opposite way.
 *
 * Drag RIGHT → the scene appears to rotate right (the eye orbits to the camera's left).
 * Drag DOWN  → the eye rises, so you look down on the subject — the same as pulling its top toward you.
 *
 * `sensitivity` is radians per pixel. `pitchScale` trims the vertical rate against the horizontal, because a
 * screen is wider than it is tall and an equal rate feels twice as fast going up.
 */
export function dragToOrbit(d: DragDelta, sensitivity: number, pitchScale = 0.8): TurnDelta {
    return { dYaw: d.dx * sensitivity, dPitch: d.dy * sensitivity * pitchScale };
}

/**
 * LOOK — first person. Direct: the view turns the way your hand goes.
 *
 * Drag RIGHT → the view turns right. Drag DOWN → the view looks down.
 *
 * `invertY` is the one preference a player genuinely expects to find in a menu; nothing else here is a
 * matter of taste.
 */
export function dragToLook(d: DragDelta, sensitivity: number, invertY = false): TurnDelta {
    return { dYaw: d.dx * sensitivity, dPitch: d.dy * sensitivity * (invertY ? -1 : 1) };
}

/**
 * SPIN — a model on a turntable. Grab-and-drag on the OBJECT: it follows your hand.
 *
 * Drag RIGHT → the object turns right (its left face swings toward you).
 * Drag DOWN  → the object tips its top toward you.
 *
 * The visible result matches ORBIT, which is the whole trap: the same picture, reached by turning the
 * object rather than the camera. Use this when the subject is one thing and the camera should stay put —
 * an inspector, a character select, a product view — and ORBIT when the camera is exploring a scene.
 */
export function dragToSpin(d: DragDelta, sensitivity: number, pitchScale = 0.8): TurnDelta {
    return { dYaw: d.dx * sensitivity, dPitch: d.dy * sensitivity * pitchScale };
}
