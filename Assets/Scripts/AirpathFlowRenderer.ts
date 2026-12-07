// AirpathFlowRenderer.ts - draws the flow ribbons (MeshBuilder strips) and the stale-floor patch.
// @inputs: ribbonMaterial, staleMaterial (Material), ribbonHeightCm, ribbonWidthCm, reflowSeconds.
// Lives on AirpathFlow, a child of the room root at local origin (room centre, floor level).
// Must not: compute flow (FlowModel does), choose words, or touch other script components.

import Event, { PublicApi } from "InteractionKit.lspkg/Utils/Event"
import { FlowResult, FlowPoint, Cell } from "./FlowModel"
import { Palette } from "./Palette"
import { NAMES, colour, modelToLocal } from "./AirpathSceneContracts"
import { OPENINGS } from "./RoomLayout"

const MAX_RIBBONS = 3

@component
export class AirpathFlowRenderer extends BaseScriptComponent {
  @input
  @allowUndefined
  ribbonMaterial: Material

  @input
  @allowUndefined
  staleMaterial: Material

  @input
  @widget(new SliderWidget(40, 200, 5))
  ribbonHeightCm: number = 100

  @input
  @widget(new SliderWidget(1, 40, 0.5))
  ribbonWidthCm: number = 18

  @input
  @widget(new SliderWidget(0.1, 3, 0.1))
  reflowSeconds: number = 0.6

  private ribbonVisuals: RenderMeshVisual[] = []
  private staleVisual: RenderMeshVisual | null = null
  private ribbonMat: Material | null = null
  private ribbonFlipMat: Material | null = null
  private staleMat: Material | null = null

  private paths: FlowPoint[][] = []
  private flipped: boolean = false
  private revealT: number = 1
  private revealing: boolean = false
  private staleCount: number = 0
  private reflowEvt = new Event<number>()

  /** Fires with the number of ribbons drawn when the reveal tween finishes. */
  onReflowDone: PublicApi<number> = this.reflowEvt.publicApi()

  onAwake(): void {
    const root = this.getSceneObject()
    if (this.ribbonMaterial) {
      this.ribbonMat = this.ribbonMaterial.clone()
      this.paint(this.ribbonMat, colour(Palette.ribbon))
      this.ribbonFlipMat = this.ribbonMaterial.clone()
      // One ribbon colour in every state; the verdict line carries the flip.
      this.paint(this.ribbonFlipMat, colour(Palette.ribbon))
    }
    if (this.staleMaterial) {
      this.staleMat = this.staleMaterial.clone()
      this.paint(this.staleMat, colour(Palette.stale))
    }
    for (let i = 0; i < MAX_RIBBONS; i++) {
      const so = global.scene.createSceneObject(NAMES.ribbonPrefix + i)
      so.setParent(root)
      so.layer = root.layer
      const v = so.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      if (this.ribbonMat) v.mainMaterial = this.ribbonMat
      so.enabled = false
      this.ribbonVisuals.push(v)
    }
    const st = global.scene.createSceneObject(NAMES.staleFloor)
    st.setParent(root)
    st.layer = root.layer
    this.staleVisual = st.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    if (this.staleMat) this.staleVisual.mainMaterial = this.staleMat
    st.enabled = false
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  /** Draw a fresh result; ribbons grow in over reflowSeconds. flipped = door present (ribbonFlip colour). */
  render(result: FlowResult, flipped: boolean): void {
    this.paths = (result && result.paths ? result.paths : []).slice(0, MAX_RIBBONS)
    this.flipped = flipped
    const mat = flipped ? this.ribbonFlipMat : this.ribbonMat
    for (const v of this.ribbonVisuals) if (mat) v.mainMaterial = mat
    this.buildStale(result ? result.staleCells : [], result ? result.cellSize : 0.5)
    this.revealT = 0
    this.revealing = true
    this.buildRibbons(0)
  }

  clear(): void {
    this.paths = []
    this.revealing = false
    for (const v of this.ribbonVisuals) v.getSceneObject().enabled = false
    if (this.staleVisual) this.staleVisual.getSceneObject().enabled = false
    this.staleCount = 0
  }

  staleCellCount(): number { return this.staleCount }
  ribbonCount(): number { return this.paths.length }
  isFlipped(): boolean { return this.flipped }

  private onUpdate(): void {
    if (!this.revealing) return
    const dur = Math.max(0.05, this.reflowSeconds)
    this.revealT = Math.min(1, this.revealT + getDeltaTime() / dur)
    const eased = 1 - Math.pow(1 - this.revealT, 3)
    this.buildRibbons(eased)
    if (this.revealT >= 1) {
      this.revealing = false
      this.reflowEvt.invoke(this.paths.length)
    }
  }

  private buildRibbons(frac: number): void {
    for (let r = 0; r < this.ribbonVisuals.length; r++) {
      const v = this.ribbonVisuals[r]
      const path = this.paths[r]
      if (!path || path.length < 2) {
        v.getSceneObject().enabled = false
        continue
      }
      const n = Math.max(2, Math.ceil(path.length * frac))
      const mesh = this.stripMesh(this.ribbonPoints(path).slice(0, n), path)
      if (mesh) {
        v.mesh = mesh
        v.getSceneObject().enabled = true
      }
    }
  }

  /** Local-cm ribbon points: ends snap to the nearest opening centre (10 cm inside the wall), the
   *  middle sags to ribbonHeightCm on a sine, so it stays low inside the room (80-150 cm). */
  private ribbonPoints(path: FlowPoint[]): vec3[] {
    const pos: vec3[] = path.map((p) => modelToLocal(p, this.ribbonHeightCm))
    const last = pos.length - 1
    const snap = (q: vec3): vec3 => {
      let best = OPENINGS[0]
      let bd = Infinity
      for (const o of OPENINGS) {
        const d = (o.centre.x - q.x) * (o.centre.x - q.x) + (o.centre.z - q.z) * (o.centre.z - q.z)
        if (d < bd) { bd = d; best = o }
      }
      const inset = best.centre.z > 0 ? -10 : best.centre.z < 0 ? 10 : 0
      return new vec3(best.centre.x, Math.min(150, Math.max(80, best.centre.y)), best.centre.z + inset)
    }
    const a = snap(pos[0])
    const b = snap(pos[last])
    pos[0] = a
    pos[last] = b
    for (let i = 0; i <= last; i++) {
      const s = last > 0 ? i / last : 0
      const ends = a.y + (b.y - a.y) * s
      const y = ends + (this.ribbonHeightCm - ends) * Math.sin(Math.PI * s)
      pos[i] = new vec3(pos[i].x, Math.min(150, Math.max(80, y)), pos[i].z)
    }
    return pos
  }

  private stripMesh(pos: vec3[], pts: FlowPoint[]): RenderMesh | null {
    const mb = this.newBuilder()
    const verts: number[] = []
    const idx: number[] = []
    for (let i = 0; i < pos.length; i++) {
      const a = pos[Math.max(0, i - 1)]
      const b = pos[Math.min(pos.length - 1, i + 1)]
      let tx = b.x - a.x
      let tz = b.z - a.z
      const tl = Math.sqrt(tx * tx + tz * tz) || 1
      tx /= tl
      tz /= tl
      // Never thinner than 60% of the width, so slow corner air still reads at 960 px.
      const half = (this.ribbonWidthCm * (0.6 + 0.4 * Math.max(0, Math.min(1, pts[i].speed)))) / 2
      const nx = -tz * half
      const nz = tx * half
      const u = pos.length > 1 ? i / (pos.length - 1) : 0
      const p = pos[i]
      // X cross-section: a flat strip plus an upright strip, so the ribbon reads from any angle.
      verts.push(p.x + nx, p.y, p.z + nz, 0, 1, 0, u, 0)
      verts.push(p.x - nx, p.y, p.z - nz, 0, 1, 0, u, 1)
      verts.push(p.x, p.y + half, p.z, -tz, 0, tx, u, 0)
      verts.push(p.x, p.y - half, p.z, -tz, 0, tx, u, 1)
      if (i > 0) {
        const k = (i - 1) * 4
        idx.push(k, k + 4, k + 1, k + 1, k + 4, k + 5)
        idx.push(k + 2, k + 6, k + 3, k + 3, k + 6, k + 7)
      }
    }
    if (idx.length === 0) return null
    mb.appendVerticesInterleaved(verts)
    mb.appendIndices(idx)
    mb.updateMesh()
    return mb.getMesh()
  }

  private buildStale(cells: Cell[], cellSizeM: number): void {
    this.staleCount = cells ? cells.length : 0
    if (!this.staleVisual) return
    if (!cells || cells.length === 0) {
      this.staleVisual.getSceneObject().enabled = false
      return
    }
    const mb = this.newBuilder()
    const half = (cellSizeM * 100) / 2 // full cell pitch: neighbours share edges, one seamless floor
    const verts: number[] = []
    const idx: number[] = []
    let k = 0
    for (const c of cells) {
      if (k + 4 > 65000) break
      const p = modelToLocal(c, 4) // 4 cm up: clears the preview rug
      verts.push(p.x - half, p.y, p.z - half, 0, 1, 0, 0, 0)
      verts.push(p.x + half, p.y, p.z - half, 0, 1, 0, 1, 0)
      verts.push(p.x + half, p.y, p.z + half, 0, 1, 0, 1, 1)
      verts.push(p.x - half, p.y, p.z + half, 0, 1, 0, 0, 1)
      idx.push(k, k + 2, k + 1, k, k + 3, k + 2)
      k += 4
    }
    mb.appendVerticesInterleaved(verts)
    mb.appendIndices(idx)
    mb.updateMesh()
    this.staleVisual.mesh = mb.getMesh()
    this.staleVisual.getSceneObject().enabled = true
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

  private paint(mat: Material, c: vec4): void {
    try {
      mat.mainPass.baseColor = c
    } catch (e) {
      // material without baseColor: keep its own colour
    }
    try {
      mat.mainPass.twoSided = true
    } catch (e) {
      // not exposed on this material
    }
  }
}
