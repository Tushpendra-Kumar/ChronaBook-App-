package com.codebytushu.chronabook

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

class PdfGeneratorModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "PdfGeneratorModule"

  @ReactMethod
  fun generatePdf(payloadJson: String, promise: Promise) {
    val pdf = PdfDocument()
    try {
      val payload = JSONObject(payloadJson)
      val rawFilename = payload.optString("filename", "ChronaBook_Report.pdf")
        .replace(Regex("[^a-zA-Z0-9._-]"), "_")
      val filename = if (rawFilename.lowercase().endsWith(".pdf")) rawFilename else "$rawFilename.pdf"

      val title = payload.optString("title", "ChronaBook Report")
      val subtitle = payload.optString("subtitle", "")
      val meta = payload.optString("meta", "")
      val footer = payload.optString("footer", "Powered by CodeByTushu · Secure. Reliable. Trusted.")
      val sections = payload.optJSONArray("sections") ?: JSONArray()

      // A4 size in points (72 dpi)
      val pageW = 595
      val pageH = 842
      val marginX = 36f
      val contentW = pageW - marginX * 2f
      val bottomLimit = pageH - 48f

      val bgPaint = Paint().apply { color = Color.WHITE; style = Paint.Style.FILL }
      val darkPaint = Paint().apply { color = Color.parseColor("#111216"); style = Paint.Style.FILL }
      val zebraPaint = Paint().apply { color = Color.parseColor("#F5F5F7"); style = Paint.Style.FILL }
      val linePaint = Paint().apply { color = Color.parseColor("#E5E7EB"); strokeWidth = 1f; style = Paint.Style.STROKE }
      val heavyLinePaint = Paint().apply { color = Color.parseColor("#111216"); strokeWidth = 2f; style = Paint.Style.STROKE }

      val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#111216")
        textSize = 20f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      }
      val subPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#4B5563")
        textSize = 10.5f
      }
      val metaPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#6B7280")
        textSize = 9.5f
      }
      val badgeTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 8.5f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      }
      val secTitlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#111216")
        textSize = 11f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      }
      val thPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 9f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      }
      val cellPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#111216")
        textSize = 9f
      }
      val cellBoldPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#111216")
        textSize = 9f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      }
      val emptyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#6B7280")
        textSize = 9.5f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.ITALIC)
      }
      val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#6B7280")
        textSize = 8.5f
      }

      var pageNum = 0
      var page: PdfDocument.Page? = null
      var canvas: Canvas? = null
      var y = 0f

      fun drawFooter(c: Canvas, num: Int) {
        c.drawLine(marginX, pageH - 36f, pageW - marginX, pageH - 36f, linePaint)
        c.drawText(footer, marginX, pageH - 22f, footerPaint)
        val pLabel = "Page $num"
        val pw = footerPaint.measureText(pLabel)
        c.drawText(pLabel, pageW - marginX - pw, pageH - 22f, footerPaint)
      }

      fun startPage(): Canvas {
        if (page != null && canvas != null) {
          drawFooter(canvas!!, pageNum)
          pdf.finishPage(page!!)
        }
        pageNum++
        val info = PdfDocument.PageInfo.Builder(pageW, pageH, pageNum).create()
        page = pdf.startPage(info)
        canvas = page!!.canvas
        canvas!!.drawRect(0f, 0f, pageW.toFloat(), pageH.toFloat(), bgPaint)
        y = 40f
        return canvas!!
      }

      fun ensureSpace(needed: Float) {
        if (canvas == null || y + needed > bottomLimit) {
          startPage()
        }
      }

      fun clipText(text: String, paint: Paint, maxW: Float): String {
        val clean = text.replace("\n", " ").replace("\r", " ").trim()
        if (maxW <= 8f) return ""
        if (paint.measureText(clean) <= maxW) return clean
        val ellipsis = "..."
        val ellW = paint.measureText(ellipsis)
        var end = clean.length
        while (end > 0 && paint.measureText(clean, 0, end) + ellW > maxW) {
          end--
        }
        return if (end > 0) clean.substring(0, end) + ellipsis else ""
      }

      fun drawTableHeader(c: Canvas, cols: JSONArray, colWidths: FloatArray) {
        val rowH = 22f
        c.drawRect(marginX, y, marginX + contentW, y + rowH, darkPaint)
        var x = marginX
        for (i in 0 until cols.length()) {
          val label = clipText(cols.optString(i, ""), thPaint, colWidths[i] - 10f)
          c.drawText(label, x + 5f, y + 14.5f, thPaint)
          x += colWidths[i]
        }
        y += rowH
      }

      // First page header
      val c0 = startPage()
      val badgeW = 68f
      val badgeH = 20f
      val badgeRect = RectF(pageW - marginX - badgeW, y - 4f, pageW - marginX, y - 4f + badgeH)
      c0.drawRoundRect(badgeRect, 10f, 10f, darkPaint)
      val badgeLbl = "PDF REPORT"
      val blw = badgeTextPaint.measureText(badgeLbl)
      c0.drawText(badgeLbl, badgeRect.left + (badgeW - blw) / 2f, badgeRect.top + 13f, badgeTextPaint)

      c0.drawText(clipText(title, titlePaint, contentW - badgeW - 14f), marginX, y + 14f, titlePaint)
      y += 28f
      if (subtitle.isNotEmpty()) {
        c0.drawText(clipText(subtitle, subPaint, contentW), marginX, y, subPaint)
        y += 15f
      }
      if (meta.isNotEmpty()) {
        c0.drawText(clipText(meta, metaPaint, contentW), marginX, y, metaPaint)
        y += 14f
      }
      y += 4f
      c0.drawLine(marginX, y, pageW - marginX, y, heavyLinePaint)
      y += 18f

      // Sections
      for (sIdx in 0 until sections.length()) {
        val sec = sections.optJSONObject(sIdx) ?: continue
        val secTitle = sec.optString("title", "").uppercase()
        val countLabel = sec.optString("countLabel", "")
        val type = sec.optString("type", "table")
        val emptyText = sec.optString("emptyText", "No records found.")
        val rows = sec.optJSONArray("rows") ?: JSONArray()

        ensureSpace(48f)
        val c = canvas!!
        if (secTitle.isNotEmpty()) {
          c.drawText(secTitle, marginX, y + 10f, secTitlePaint)
          if (countLabel.isNotEmpty()) {
            val cw = metaPaint.measureText(countLabel)
            c.drawText(countLabel, pageW - marginX - cw, y + 10f, metaPaint)
          }
          y += 18f
        }

        if (type == "kv") {
          if (rows.length() == 0) {
            c.drawText(emptyText, marginX, y + 12f, emptyPaint)
            y += 24f
          } else {
            val rowH = 22f
            val keyW = contentW * 0.42f
            for (rIdx in 0 until rows.length()) {
              ensureSpace(rowH + 4f)
              val rc = canvas!!
              val row = rows.optJSONArray(rIdx) ?: continue
              val k = row.optString(0, "")
              val v = row.optString(1, "")
              if (rIdx % 2 == 0) {
                rc.drawRect(marginX, y, marginX + contentW, y + rowH, zebraPaint)
              }
              rc.drawRect(marginX, y, marginX + contentW, y + rowH, linePaint)
              rc.drawText(clipText(k, cellBoldPaint, keyW - 14f), marginX + 8f, y + 14.5f, cellBoldPaint)
              rc.drawText(clipText(v, cellPaint, contentW - keyW - 14f), marginX + keyW + 8f, y + 14.5f, cellPaint)
              y += rowH
            }
            y += 16f
          }
        } else {
          val cols = sec.optJSONArray("columns") ?: JSONArray()
          if (rows.length() == 0 || cols.length() == 0) {
            ensureSpace(26f)
            val ec = canvas!!
            ec.drawRoundRect(RectF(marginX, y, marginX + contentW, y + 28f), 6f, 6f, zebraPaint)
            ec.drawText(clipText(emptyText, emptyPaint, contentW - 20f), marginX + 10f, y + 17.5f, emptyPaint)
            y += 42f
          } else {
            val colCount = cols.length()
            val colWidths = FloatArray(colCount) { contentW / colCount.toFloat() }
            ensureSpace(46f)
            drawTableHeader(canvas!!, cols, colWidths)
            val rowH = 20f
            for (rIdx in 0 until rows.length()) {
              if (y + rowH > bottomLimit) {
                val nc = startPage()
                drawTableHeader(nc, cols, colWidths)
              }
              val rc = canvas!!
              val row = rows.optJSONArray(rIdx) ?: continue
              if (rIdx % 2 == 1) {
                rc.drawRect(marginX, y, marginX + contentW, y + rowH, zebraPaint)
              }
              rc.drawLine(marginX, y + rowH, marginX + contentW, y + rowH, linePaint)
              var x = marginX
              for (cIdx in 0 until colCount) {
                val valStr = clipText(row.optString(cIdx, ""), cellPaint, colWidths[cIdx] - 8f)
                rc.drawText(valStr, x + 4f, y + 13.5f, cellPaint)
                x += colWidths[cIdx]
              }
              y += rowH
            }
            y += 18f
          }
        }
      }

      if (page != null && canvas != null) {
        drawFooter(canvas!!, pageNum)
        pdf.finishPage(page!!)
      }

      val outFile = File(reactApplicationContext.cacheDir, filename)
      FileOutputStream(outFile).use { fos ->
        pdf.writeTo(fos)
      }
      promise.resolve("file://${outFile.absolutePath}")
    } catch (e: Exception) {
      promise.reject("PDF_GEN_ERROR", e.message ?: "Failed to generate PDF", e)
    } finally {
      pdf.close()
    }
  }
}
