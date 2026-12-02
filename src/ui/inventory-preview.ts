import type { Profile } from '../domain/profile'
import { itemPreview } from './relicary'

const selector = '.inventory-cell[data-value]'
const cellFor = (target: EventTarget | null) => target instanceof Element ? target.closest<HTMLButtonElement>(selector) : null

export class InventoryPreview {
  private readonly tooltip = document.createElement('div')
  private anchor?: HTMLButtonElement

  constructor(view: HTMLElement, profile: () => Profile | null) {
    this.tooltip.id = 'inventory-preview'
    this.tooltip.className = 'inventory-preview'
    this.tooltip.setAttribute('role', 'tooltip')
    this.tooltip.hidden = true
    view.after(this.tooltip)

    const show = (event: Event) => {
      const cell = cellFor(event.target)
      const current = profile()
      if (current && cell?.dataset.value && cell !== this.anchor) this.show(cell, itemPreview(current, cell.dataset.value))
    }
    const leave = (event: MouseEvent | FocusEvent) => {
      if (cellFor(event.target) !== this.anchor) return
      if (!(event.relatedTarget instanceof Node) || !this.anchor?.contains(event.relatedTarget)) this.hide()
    }
    view.addEventListener('pointerover', (event) => { if (event.pointerType !== 'touch') show(event) })
    view.addEventListener('pointerout', leave)
    view.addEventListener('focusin', (event) => { if (cellFor(event.target)?.matches(':focus-visible')) show(event) })
    view.addEventListener('focusout', leave)
    view.addEventListener('click', () => this.hide())
    window.addEventListener('resize', () => this.hide())
    window.addEventListener('scroll', () => this.hide(), { passive: true })
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') this.hide() })
  }

  hide(): void {
    this.anchor?.removeAttribute('aria-describedby')
    this.anchor = undefined
    this.tooltip.hidden = true
  }

  private show(cell: HTMLButtonElement, preview: string): void {
    this.hide()
    if (!preview) return
    this.anchor = cell
    this.tooltip.innerHTML = preview
    this.tooltip.hidden = false
    cell.setAttribute('aria-describedby', this.tooltip.id)
    const gap = 8
    const cellBounds = cell.getBoundingClientRect()
    const { width, height } = this.tooltip.getBoundingClientRect()
    const left = cellBounds.right + gap + width <= innerWidth ? cellBounds.right + gap : cellBounds.left - width - gap
    this.tooltip.style.left = `${Math.max(gap, left)}px`
    this.tooltip.style.top = `${Math.max(gap, Math.min(cellBounds.top, innerHeight - height - gap))}px`
  }
}
