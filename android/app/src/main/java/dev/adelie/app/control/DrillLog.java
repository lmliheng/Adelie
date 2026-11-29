package dev.adelie.app.control;

import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.Charset;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * 最近一次「走一遍看看」的结果。
 *
 * <p>演练结果原本只在那个弹层里：点「好」就没了，人回头想发给人看还得再跑一遍 ——
 * 而无障碍关掉的时候重跑只会得到一串红叉，第一现场反倒没了。
 * 所以跑完就落一份到 `files/adelie/drill-last.txt`，诊断包直接带上这一段。
 *
 * <p>只留最后一次（和崩溃留痕一样）：连着跑几遍时，最有用的往往就是失败的那一次。
 */
public final class DrillLog {

    static final String FILE = "drill-last.txt";
    private static final Charset UTF8 = Charset.forName("UTF-8");

    private DrillLog() {
    }

    /** 放在数据目录里（和 Adelie 的解包目录同一层），不会被「清缓存」清掉。 */
    public static File file(Context ctx) {
        File dir = new File(ctx.getFilesDir(), "adelie");
        if (!dir.isDirectory()) dir.mkdirs();
        return new File(dir, FILE);
    }

    /** 结果头一行：时间 + 一句话结论，下面接步骤原文。写不下来就咽掉 —— 演练本身不该因为它失败。 */
    public static void save(Context ctx, String report, boolean ok) {
        if (ctx == null) return;
        try {
            StringBuilder sb = new StringBuilder(512);
            sb.append(new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US)
                    .format(new Date()));
            sb.append(ok ? " · 都正常" : " · 有一项没过").append('\n');
            if (report != null && !report.isEmpty()) sb.append(report).append('\n');
            OutputStream out = new FileOutputStream(file(ctx), false);
            try {
                out.write(sb.toString().getBytes(UTF8));
                out.flush();
            } finally {
                try {
                    out.close();
                } catch (Exception ignored) {
                }
            }
        } catch (Throwable ignored) {
            // 存不下来不影响人看结果
        }
    }

    /** 上次演练的全文；没跑过或读不到都是空串。 */
    public static String read(Context ctx) {
        if (ctx == null) return "";
        File f = file(ctx);
        if (!f.isFile() || f.length() == 0) return "";
        InputStream in = null;
        try {
            in = new FileInputStream(f);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new String(out.toByteArray(), UTF8);
        } catch (Exception e) {
            return "";
        } finally {
            if (in != null) {
                try {
                    in.close();
                } catch (Exception ignored) {
                }
            }
        }
    }

    /** 有没有跑过。 */
    public static boolean has(Context ctx) {
        if (ctx == null) return false;
        File f = file(ctx);
        return f.isFile() && f.length() > 0;
    }

    /** 那次演练的时间（文件修改时间）；没有就是 0。 */
    public static long time(Context ctx) {
        if (ctx == null) return 0L;
        File f = file(ctx);
        return f.isFile() ? f.lastModified() : 0L;
    }

    public static void clear(Context ctx) {
        if (ctx == null) return;
        File f = file(ctx);
        if (f.isFile()) f.delete();
    }
}
