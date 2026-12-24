'use client'
import { useEffect, useRef, useState } from 'react'
import { Check, Crop, ImagePlus, RotateCcw, X } from 'lucide-react'

export type CropSettings = { ratio: 'square' | 'portrait' | 'wide' | 'original'; zoom: number; x: number; y: number }
export type DraftMedia = { url: string; file?: File; original?: File; crop?: CropSettings }
export type CropTask = { role: string; file: File; settings?: CropSettings }

const defaults: CropSettings = { ratio: 'original', zoom: 1, x: 50, y: 50 }
const ratios = { square: 1, portrait: 4/5, wide: 16/9 }
export const photoAccept = 'image/jpeg,image/png,image/webp,image/avif'
export function safePhoto(file: File) {
  return photoAccept.split(',').includes(file.type) && file.size > 0 && file.size <= 35_000_000
}
function draw(canvas: HTMLCanvasElement, img: HTMLImageElement, crop: CropSettings, max: number) {
  const { naturalWidth: iw, naturalHeight: ih } = img
  const ratio = crop.ratio === 'original' ? iw / ih : ratios[crop.ratio]
  const sw = Math.min(iw, ih * ratio) / crop.zoom
  const sh = sw / ratio
  canvas.width = Math.max(1, Math.round(sw * Math.min(1, max / Math.max(sw, sh))))
  canvas.height = Math.max(1, Math.round(sh * Math.min(1, max / Math.max(sw, sh))))
  const context = canvas.getContext('2d')!
  context.drawImage(img, (iw - sw) * crop.x / 100, (ih - sh) * crop.y / 100, sw, sh, 0, 0, canvas.width, canvas.height)
}
export function CropDialog({ task, onDone, onSkip }: { task: CropTask; onDone: (media: DraftMedia) => void; onSkip: () => void }) {
  const [crop, setCrop] = useState(task.settings ?? defaults)
  const [image, setImage] = useState<HTMLImageElement>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const preview = useRef<HTMLCanvasElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const next = new Image()
    const url = URL.createObjectURL(task.file)
    next.onload = () => {
      if (next.naturalWidth * next.naturalHeight > 40_000_000) setError('Use a photo under 40 megapixels.')
      else setImage(next)
    }
    next.onerror = () => setError('This photo could not be decoded.')
    next.src = url
    dialog.current?.showModal()
    return () => { next.onload = null; next.onerror = null; URL.revokeObjectURL(url) }
  }, [task])
  useEffect(() => { if (image && preview.current) draw(preview.current, image, crop, 460) }, [image, crop])
  function apply() {
    if (!image) return
    setBusy(true)
    const output = document.createElement('canvas')
    draw(output, image, crop, 1600)
    output.toBlob(blob => {
      if (!blob || blob.type !== 'image/webp' || blob.size > 4_000_000) {
        setError('This browser could not compress the photo to WebP. Try using a smaller photo or a current browser.')
        setBusy(false)
        return
      }
      const file = new File([blob], 'cropped.webp', { type: 'image/webp' })
      onDone({ url: URL.createObjectURL(file), file, original: task.file, crop })
    }, 'image/webp', .88)
  }
  return <dialog ref={dialog} aria-labelledby="crop-title" className="studio-dialog" onCancel={event => { event.preventDefault(); if (!busy) onSkip() }}>
    <div className="dialog-head"><h2 id="crop-title"><Crop size={21}/> Crop and position</h2><button type="button" className="icon-button" onClick={onSkip} disabled={busy} aria-label="Cancel crop"><X size={20}/></button></div>
    {image ? <canvas ref={preview} className="crop-canvas" aria-label="Photo crop preview"/> : !error && <p>Preparing your photo…</p>}
    <label>Aspect ratio<select value={crop.ratio} onChange={e => setCrop({ ...crop, ratio: e.target.value as CropSettings['ratio'] })}>
      <option value="original">Original</option><option value="square">Square</option><option value="portrait">Portrait</option><option value="wide">Landscape</option>
    </select></label>
    {(['zoom', 'x', 'y'] as const).map(key => <label className="range-field" key={key}><span>{{ zoom: 'Zoom', x: 'Horizontal position', y: 'Vertical position' }[key]}</span>
      <input type="range" min={key === 'zoom' ? 1 : 0} max={key === 'zoom' ? 3 : 100} step={key === 'zoom' ? .02 : 1}
        value={crop[key]} onChange={e => setCrop({ ...crop, [key]: Number(e.target.value) })}/><output>{crop[key]}</output></label>)}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="tool-row"><button className="button button-primary" type="button" disabled={!image || busy} onClick={apply}><Check size={16}/> Apply photo</button>
      <button className="button button-outline" type="button" onClick={() => setCrop(defaults)}><RotateCcw size={15}/> Reset crop</button></div>
  </dialog>
}
export function UploadSlot({ label, role, media, onPick, onRemove, onCrop }: {
  label: string; role: string; media?: DraftMedia; onPick: (files: File[]) => void; onRemove: () => void; onCrop: () => void;
}) {
  return <div className="upload-slot" onDragOver={event => event.preventDefault()} onDrop={event => {
    event.preventDefault()
    onPick(Array.from(event.dataTransfer.files).slice(0, 1))
  }}>
    <div className="upload-thumb">{media
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={media.url} alt=""/> : <ImagePlus size={19}/>}</div>
    <span>{label}</span>
    <div className="upload-actions"><label className="text-button file-button">{media ? 'Replace' : 'Choose file'}<input aria-label={`Upload ${label.toLowerCase()}`} type="file" accept={photoAccept}
      onChange={e => { onPick(Array.from(e.target.files ?? [])); e.target.value = '' }}/></label>
      {media && <><button type="button" className="icon-button" onClick={onCrop} aria-label={`Crop ${label.toLowerCase()}`}><Crop size={16}/></button>
        <button type="button" className="icon-button" onClick={onRemove} aria-label={`Remove ${label.toLowerCase()}`}><X size={16}/></button></>}
    </div>
    <span className="sr-only">{role}</span>
  </div>
}
