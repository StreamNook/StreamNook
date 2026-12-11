package app.streamnook

import android.content.Context
import android.graphics.Color
import android.graphics.Rect
import android.view.View
import android.view.ViewGroup
import kotlin.math.min

/**
 * The picture of the other screen: one cell per stream, laid out to give each
 * 16:9 stream the most room the screen allows. One stream fills the screen;
 * more share it in rows. Each cell letterboxes its own picture, so the cells
 * only decide who gets how much of the screen.
 */
class TvTileGrid(ctx: Context) : ViewGroup(ctx) {
  private var rects: List<Rect> = emptyList()
  private val gap = (resources.displayMetrics.density * 3f).toInt()

  init {
    setBackgroundColor(Color.BLACK)
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val w = MeasureSpec.getSize(widthMeasureSpec)
    val h = MeasureSpec.getSize(heightMeasureSpec)
    setMeasuredDimension(w, h)
    val shown = (0 until childCount).map { getChildAt(it) }.filter { it.visibility != View.GONE }
    rects = cells(shown.size, w, h, gap)
    shown.forEachIndexed { i, child ->
      val r = rects[i]
      child.measure(
        MeasureSpec.makeMeasureSpec(r.width(), MeasureSpec.EXACTLY),
        MeasureSpec.makeMeasureSpec(r.height(), MeasureSpec.EXACTLY),
      )
    }
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    val shown = (0 until childCount).map { getChildAt(it) }.filter { it.visibility != View.GONE }
    shown.forEachIndexed { i, child ->
      val c = rects.getOrNull(i) ?: return@forEachIndexed
      child.layout(c.left, c.top, c.right, c.bottom)
    }
  }

  companion object {
    /**
     * `n` cells in a `w` x `h` area, in reading order. The column count is the
     * one that leaves the biggest 16:9 picture in a cell; a short last row is
     * centred.
     */
    fun cells(n: Int, w: Int, h: Int, gap: Int): List<Rect> {
      if (n <= 0) return emptyList()
      if (n == 1) return listOf(Rect(0, 0, w, h))
      var cols = 1
      var best = -1.0
      for (c in 1..n) {
        val rows = (n + c - 1) / c
        val cw = (w - gap * (c - 1)).toDouble() / c
        val ch = (h - gap * (rows - 1)).toDouble() / rows
        val pictureW = min(cw, ch * 16.0 / 9.0)
        val area = pictureW * pictureW * 9.0 / 16.0
        if (area > best + 1e-6) {
          best = area
          cols = c
        }
      }
      val rows = (n + cols - 1) / cols
      val cw = (w - gap * (cols - 1)) / cols
      val ch = (h - gap * (rows - 1)) / rows
      return (0 until n).map { i ->
        val row = i / cols
        val inRow = min(cols, n - row * cols)
        val rowW = inRow * cw + gap * (inRow - 1)
        val left = (w - rowW) / 2 + (i % cols) * (cw + gap)
        val top = row * (ch + gap)
        Rect(left, top, left + cw, top + ch)
      }
    }
  }
}
