package dev.adelie.app.control;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.content.Context;

import androidx.test.core.app.ApplicationProvider;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

import java.io.File;

/**
 * 演练结果留档：弹层关掉之后还能不能再拿到那一份。
 *
 * <p>用户点「走一遍看看」，结果原来只在弹层里；关掉就没了，回头要发给人看只能重跑一遍 ——
 * 而无障碍正好关着时重跑只剩一串红叉，第一现场反而丢了。所以跑完落一份文件，诊断包带上。
 * 这里锁住四件事：存下来的是全文、结论分得清、只留最后一次、写不下来也不炸。
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class DrillLogTest {

    private Context ctx;

    @Before
    public void setUp() {
        ctx = ApplicationProvider.getApplicationContext();
        DrillLog.clear(ctx);
    }

    @After
    public void tearDown() {
        DrillLog.clear(ctx);
    }

    @Test
    public void savedReportKeepsEveryLineAndTheVerdict() {
        DrillLog.save(ctx, "✓ 无障碍：已连上\n✓ 读屏：读到 12 个控件", true);

        String text = DrillLog.read(ctx);
        assertTrue(text, text.contains("都正常"));
        assertTrue(text, text.contains("✓ 无障碍：已连上"));
        assertTrue(text, text.contains("✓ 读屏：读到 12 个控件"));
        // 头一行是时间：形如 2026-11-29 10:32
        assertTrue(text, text.matches("(?s)^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2} .*"));
    }

    @Test
    public void aFailedDrillSaysSo() {
        DrillLog.save(ctx, "✗ 无障碍：没连上\n– 读屏：跳过了", false);

        String text = DrillLog.read(ctx);
        assertTrue(text, text.contains("有一项没过"));
        assertFalse(text, text.contains("都正常"));
    }

    @Test
    public void nothingYetReadsEmpty() {
        assertEquals("", DrillLog.read(ctx));
        assertFalse(DrillLog.has(ctx));
        assertEquals(0L, DrillLog.time(ctx));
    }

    @Test
    public void theSecondDrillReplacesTheFirst() {
        DrillLog.save(ctx, "✓ 第一次", true);
        DrillLog.save(ctx, "✗ 第二次", false);

        String text = DrillLog.read(ctx);
        assertTrue(text, text.contains("第二次"));
        assertFalse(text, text.contains("第一次"));
        assertTrue(DrillLog.has(ctx));
    }

    @Test
    public void clearForgetsIt() {
        DrillLog.save(ctx, "✓ 一次", true);
        DrillLog.clear(ctx);

        assertEquals("", DrillLog.read(ctx));
        assertFalse(DrillLog.has(ctx));
    }

    /** 路径被别的东西占了（比如同名的目录）：存不进去也不能把演练本身带崩。 */
    @Test
    public void aBrokenPathDoesNotThrow() throws Exception {
        File file = DrillLog.file(ctx);
        assertTrue(file.delete() || !file.exists());
        assertTrue(file.mkdirs());

        DrillLog.save(ctx, "✓ 一次", true);

        assertEquals("", DrillLog.read(ctx));
        assertFalse(DrillLog.has(ctx));
    }

    @Test
    public void anEmptyReportStillRecordsTheVerdict() {
        DrillLog.save(ctx, "", false);

        String text = DrillLog.read(ctx);
        assertTrue(text, text.contains("有一项没过"));
        assertTrue(DrillLog.has(ctx));
    }
}
