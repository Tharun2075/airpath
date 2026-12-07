// AirpathWallSpots.ts - the three pinchable wall spots (window/door outlines + target quads).
// Owns: per-spot visuals, colliders and Interactables, built as children of each wired spot object.
// Expects: spotObjects[] wired in SPOTS order (N_WIN, W_WIN, E_DOOR; Spot_S_Door is disabled and ignored), each sitting on its RoomLayout opening and rotated so +Z faces into the room.
// Must not: compute flow, hold the opening list, play sound, or show text.
import Event, { PublicApi } from "InteractionKit.lspkg/Utils/Event"
import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import { Palette } from "./Palette"
import { SPOTS, colour } from "./AirpathSceneContracts"
import { OPENINGS } from "./RoomLayout"

interface SpotRig {
  id: string
  root: SceneObject
  outlineMat: Material | null
  targetMat: Material | null
  frameMats: Material[]
  interactable: Interactable | null
  collider: ColliderComponent | null
  hovered: boolean
  active: boolean
}

@component
export class AirpathWallSpots extends BaseScriptComponent {
  @input
  @hint("Spot roots in SPOTS order: N window, W window, E door, S door")
  spotObjects: SceneObject[] = []

  @input
  @allowUndefined
  @hint("Unlit material for the window/door outline (cloned per spot)")
  markerMaterial: Material

  @input
  @allowUndefined
  @hint("Unlit transparent material for the pinch target (cloned per spot)")
  targetMaterial: Material

  @input
  @widget(new SliderWidget(30, 80, 1))
  @hint("Pinch target size in cm")
  targetSizeCm: number = 60

  @input
  @hint("Draw the spot colliders as wireframes")
  debugColliders: boolean = false

  private pinchEvt = new Event<string>()
  onSpotPinched: PublicApi<string> = this.pinchEvt.publicApi()

  private rigs: SpotRig[] = []
  private started = false

  onAwake(): void {
    if (!this.spotObjects || this.spotObjects.length === 0) {
      print("[Airpath] AirpathWallSpots: spotObjects not wired")
    }
    const n = Math.min(this.spotObjects ? this.spotObjects.length : 0, SPOTS.length)
    for (let i = 0; i < n; i++) {
      const root = this.spotObjects[i]
      if (!root) continue
      this.rigs.push(this.buildSpot(SPOTS[i].id, SPOTS[i].opening.kind === "door", root))
    }
    this.bindRoomFrames()
    this.refreshColours()
    this.createEvent("OnStartEvent").bind(() => this.onStart())
  }

  private onStart(): void {
    if (this.started) return
    this.started = true
    for (const rig of this.rigs) {
      const it = rig.interactable
      if (!it) continue
      it.onHoverEnter.add(() => {
        rig.hovered = true
        this.refreshColours()
      })
      it.onHoverExit.add(() => {
        rig.hovered = false
        this.refreshColours()
      })
      it.onTriggerEnd.add(() => {
        print("[Airpath] spot pinched " + rig.id)
        this.pinchEvt.invoke(rig.id)
      })
    }
  }

  /** Marks which spots are open; open spots draw in the accent colour. */
  setActive(ids: string[]): void {
    for (const rig of this.rigs) rig.active = ids.indexOf(rig.id) >= 0
    this.refreshColours()
  }

  /** Simulates a pinch (used by tests and the editor preview). */
  pinch(id: string): void {
    this.pinchEvt.invoke(id)
  }

  spotCount(): number {
    return this.rigs.length
  }

  setDebugColliders(on: boolean): void {
    for (const rig of this.rigs) {
      if (rig.collider) rig.collider.debugDrawEnabled = on
    }
  }

  private buildSpot(id: string, isDoor: boolean, root: SceneObject): SpotRig {
    const rig: SpotRig = {
      id, root, outlineMat: null, targetMat: null, frameMats: [], interactable: null, collider: null,
      hovered: false, active: false,
    }
    const s = this.targetSizeCm

    // Pinch target: translucent quad facing +Z, with box collider + Interactable.
    const target = global.scene.createSceneObject("SpotTarget_" + id)
    target.setParent(root)
    target.getTransform().setLocalPosition(new vec3(0, 0, 1))
    const quadVis = target.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    quadVis.mesh = this.quadMesh(s, s)
    if (this.targetMaterial) {
      rig.targetMat = this.targetMaterial.clone()
      this.paint(rig.targetMat, colour(Palette.label, 0.15))
      quadVis.mainMaterial = rig.targetMat
    }
    const col = target.createComponent("Physics.ColliderComponent") as ColliderComponent
    const box = Shape.createBoxShape()
    box.size = new vec3(s, s, 10)
    col.shape = box
    col.debugDrawEnabled = this.debugColliders
    rig.collider = col
    rig.interactable = target.createComponent(Interactable.getTypeName()) as Interactable

    // Outline: four thin bars, window 40x60, door 40x90.
    const w = 40
    const h = isDoor ? 90 : 60
    const t = 2.5
    const outline = global.scene.createSceneObject("SpotOutline_" + id)
    outline.setParent(root)
    outline.getTransform().setLocalPosition(new vec3(0, 0, 2))
    const outVis = outline.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    outVis.mesh = this.frameMesh(w, h, t)
    if (this.markerMaterial) {
      rig.outlineMat = this.markerMaterial.clone()
      outVis.mainMaterial = rig.outlineMat
    }
    return rig
  }

  /** The room's own frame pieces (W1_PostL, W1_Head, ...) share one cloned material per opening. */
  private bindRoomFrames(): void {
    const prefixes: { [spot: string]: string } = {}
    for (const o of OPENINGS) prefixes[o.spot] = o.id + "_"
    const found: SceneObject[] = []
    const walk = (obj: SceneObject) => {
      found.push(obj)
      for (let i = 0; i < obj.getChildrenCount(); i++) walk(obj.getChild(i))
    }
    for (let i = 0; i < global.scene.getRootObjectsCount(); i++) walk(global.scene.getRootObject(i))
    for (const rig of this.rigs) {
      const prefix = prefixes[rig.id]
      if (!prefix) continue
      let mat: Material | null = null
      for (const obj of found) {
        if (obj.name.indexOf(prefix) !== 0) continue
        const vis = obj.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
        if (!vis || !vis.mainMaterial) continue
        if (!mat) {
          mat = vis.mainMaterial.clone()
          rig.frameMats.push(mat)
        }
        vis.mainMaterial = mat
      }
    }
  }

  private refreshColours(): void {
    for (const rig of this.rigs) {
      for (const m of rig.frameMats) this.paint(m, colour(rig.active ? Palette.accent : Palette.label))
      // Open = orange frame over an empty gap; closed = white frame with a solid pane. Hover only nudges the pane.
      if (rig.outlineMat) this.paint(rig.outlineMat, colour(rig.active ? Palette.accent : Palette.label))
      if (rig.targetMat) {
        const a = rig.active ? (rig.hovered ? 0.15 : 0) : rig.hovered ? 0.85 : 0.7
        this.paint(rig.targetMat, colour(rig.active ? Palette.accent : Palette.label, a))
      }
    }
  }

  private paint(mat: Material, c: vec4): void {
    try {
      mat.mainPass.baseColor = c
    } catch (e) {
      // material without baseColor
    }
    try {
      mat.mainPass.twoSided = true
    } catch (e) {
      // ignore
    }
  }

  private newBuilder(): MeshBuilder {
    const mb = new MeshBuilder([
      { name: "position", components: 3 },
      { name: "normal", components: 3 },
      { name: "texture0", components: 2 },
    ])
    mb.topology = MeshTopology.Triangles
    mb.indexType = MeshIndexType.UInt16
    return mb
  }

  /** Appends an XY rectangle facing +Z centred at (cx, cy). */
  private appendRect(mb: MeshBuilder, verts: number[], idx: number[], cx: number, cy: number, w: number, h: number): void {
    const base = verts.length / 8
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2
    verts.push(
      x0, y0, 0, 0, 0, 1, 0, 0,
      x1, y0, 0, 0, 0, 1, 1, 0,
      x1, y1, 0, 0, 0, 1, 1, 1,
      x0, y1, 0, 0, 0, 1, 0, 1,
    )
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  private quadMesh(w: number, h: number): RenderMesh {
    const mb = this.newBuilder()
    const verts: number[] = []
    const idx: number[] = []
    this.appendRect(mb, verts, idx, 0, 0, w, h)
    mb.appendVerticesInterleaved(verts)
    mb.appendIndices(idx)
    mb.updateMesh()
    return mb.getMesh()
  }

  private frameMesh(w: number, h: number, t: number): RenderMesh {
    const mb = this.newBuilder()
    const verts: number[] = []
    const idx: number[] = []
    this.appendRect(mb, verts, idx, 0, h / 2 - t / 2, w, t)
    this.appendRect(mb, verts, idx, 0, -h / 2 + t / 2, w, t)
    this.appendRect(mb, verts, idx, -w / 2 + t / 2, 0, t, h - 2 * t)
    this.appendRect(mb, verts, idx, w / 2 - t / 2, 0, t, h - 2 * t)
    mb.appendVerticesInterleaved(verts)
    mb.appendIndices(idx)
    mb.updateMesh()
    return mb.getMesh()
  }
}
