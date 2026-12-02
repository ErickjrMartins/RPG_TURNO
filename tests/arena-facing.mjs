export async function showsMirroredRestPose(page, classId) {
  return page.evaluate(async (id) => {
    const art = new Image()
    art.src = new URL(`assets/urban-${id}-feminine-portrait-hd.webp`, document.baseURI).href
    await art.decode()
    const canvas = document.querySelector('.arena-canvas canvas')
    const box = { x: 305, y: 168, width: 140, height: 140 }
    const visible = canvas.getContext('2d').getImageData(box.x, box.y, box.width, box.height).data
    const sample = document.createElement('canvas')
    sample.width = box.width
    sample.height = box.height
    const ctx = sample.getContext('2d')
    const score = (mirrored) => {
      ctx.resetTransform()
      ctx.clearRect(0, 0, box.width, box.height)
      if (mirrored) {
        ctx.translate(box.width, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(art, -7, -2, 154, 154)
      const expected = ctx.getImageData(0, 0, box.width, box.height).data
      let difference = 0
      let compared = 0
      for (let i = 0; i < visible.length; i += 4) {
        if (expected[i + 3] < 200) continue
        difference += Math.abs(visible[i] - expected[i]) + Math.abs(visible[i + 1] - expected[i + 1])
          + Math.abs(visible[i + 2] - expected[i + 2]) + Math.abs(visible[i + 3] - expected[i + 3])
        compared++
      }
      return difference / compared
    }
    return score(true) < score(false) * 0.8
  }, classId)
}
