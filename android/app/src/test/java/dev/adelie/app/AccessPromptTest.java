package dev.adelie.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Dialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;

import androidx.appcompat.app.AlertDialog;
import androidx.test.core.app.ApplicationProvider;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowDialog;
import org.robolectric.shadows.ShadowLooper;

/**
 * 无障碍没开时弹一次对话框。
 *
 * <p>以前是一条两行小字的顶部横条，装完就停在对话页的人根本不会注意；可它决定「点了没反应」
 * 到底是 bug 还是没开权限。现在改成对话框：说清为什么要开、去哪开，一次启动只弹一次，
 * 也能选「本版本不再提醒」。
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, qualifiers = "w411dp-h891dp-xxhdpi")
public class AccessPromptTest {

    private Context ctx;

    @Before
    public void setUp() {
        ctx = ApplicationProvider.getApplicationContext();
        accessibility(null);
        prefs().edit().clear().commit();
        ShadowDialog.reset();
    }

    private SharedPreferences prefs() {
        return ctx.getSharedPreferences("adelie", Context.MODE_PRIVATE);
    }

    private void accessibility(String value) {
        Settings.Secure.putString(ctx.getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES, value);
    }

    private void enableAccessibility() {
        accessibility("dev.adelie.app/dev.adelie.app.control.AdelieAccessibilityService");
    }

    /** 核心服务就绪 + 收起启动页，这两步之后才轮到对话框。 */
    private ActivityController<MainActivity> launchReady() {
        Core.phase = "服务已就绪";
        Core.baseUrl = "http://localhost:48231";
        Core.ready = true;
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        MainActivity a = c.get();
        a.hideSplash();
        ShadowLooper.idleMainLooper();
        return c;
    }

    /** 对话框里有没有这段文字（Material 的标题不在 android.R.id.title 上，只能遍历）。 */
    private static boolean hasText(Dialog dialog, String want) {
        android.view.Window w = dialog.getWindow();
        if (w == null) return false;
        return hasText(w.getDecorView(), want);
    }

    private static boolean hasText(android.view.View v, String want) {
        if (v instanceof android.widget.TextView) {
            String t = String.valueOf(((android.widget.TextView) v).getText());
            if (t.contains(want)) return true;
        }
        if (v instanceof android.view.ViewGroup) {
            android.view.ViewGroup g = (android.view.ViewGroup) v;
            for (int i = 0; i < g.getChildCount(); i++) {
                if (hasText(g.getChildAt(i), want)) return true;
            }
        }
        return false;
    }

    private AlertDialog latest() {
        Dialog d = ShadowDialog.getLatestDialog();
        return d instanceof AlertDialog ? (AlertDialog) d : null;
    }

    @Test
    public void promptsOnceWhenAccessibilityIsOff() {
        ActivityController<MainActivity> c = launchReady();
        MainActivity a = c.get();

        a.maybePromptAccessibility();

        AlertDialog dialog = latest();
        assertNotNull("没弹对话框", dialog);
        assertTrue(dialog.isShowing());
        assertTrue("标题得说清是哪件事", hasText(dialog, a.getString(R.string.access_dialog_title)));
        assertTrue("正文要指出系统里那个开关",
                hasText(dialog, a.getString(R.string.access_dialog_body)));
        c.pause().stop().destroy();
    }

    @Test
    public void saysWhereToTurnItOn() {
        ActivityController<MainActivity> c = launchReady();
        MainActivity a = c.get();
        a.maybePromptAccessibility();

        AlertDialog dialog = latest();
        assertNotNull(dialog);
        // 标题与正文都要指向系统里那个开关，别让人自己去猜
        assertTrue(dialog.isShowing());
        assertEquals(a.getString(R.string.access_dialog_open),
                String.valueOf(dialog.getButton(DialogInterface.BUTTON_POSITIVE).getText()));
        assertEquals(a.getString(R.string.access_dialog_never),
                String.valueOf(dialog.getButton(DialogInterface.BUTTON_NEUTRAL).getText()));
        c.pause().stop().destroy();
    }

    @Test
    public void openButtonGoesStraightToTheSystemSwitch() {
        ActivityController<MainActivity> c = launchReady();
        MainActivity a = c.get();
        a.maybePromptAccessibility();
        AlertDialog dialog = latest();
        assertNotNull(dialog);

        // onCreate 期间会先发一次权限请求，清掉再点，别拿它当结果
        while (shadowOf(a).getNextStartedActivity() != null) {
            // drain
        }
        dialog.getButton(DialogInterface.BUTTON_POSITIVE).performClick();
        ShadowLooper.idleMainLooper();

        Intent next = shadowOf(a).getNextStartedActivity();
        assertNotNull(next);
        assertEquals(Settings.ACTION_ACCESSIBILITY_SETTINGS, next.getAction());
        c.pause().stop().destroy();
    }

    @Test
    public void laterKeepsQuietForThisLaunchOnly() {
        ActivityController<MainActivity> c = launchReady();
        MainActivity a = c.get();
        a.maybePromptAccessibility();
        AlertDialog dialog = latest();
        assertNotNull(dialog);

        dialog.getButton(DialogInterface.BUTTON_NEGATIVE).performClick();
        assertTrue("「稍后」不该记成永不再提",
                prefs().getString(MainActivity.hintPrefKey(SetupChecks.ACCESSIBILITY), "").isEmpty());

        // 同一次启动里再问一遍：不重复弹（只弹一次）
        ShadowDialog.reset();
        a.maybePromptAccessibility();
        assertNull(latest());
        c.pause().stop().destroy();
    }

    @Test
    public void neverComesBackForThisVersion() {
        ActivityController<MainActivity> c = launchReady();
        MainActivity a = c.get();
        a.maybePromptAccessibility();
        AlertDialog dialog = latest();
        assertNotNull(dialog);

        dialog.getButton(DialogInterface.BUTTON_NEUTRAL).performClick();
        ShadowLooper.idleMainLooper();
        assertEquals(MainActivity.versionTag(ctx),
                prefs().getString(MainActivity.hintPrefKey(SetupChecks.ACCESSIBILITY), ""));
        c.pause().stop().destroy();

        ShadowDialog.reset();
        ActivityController<MainActivity> again = launchReady();
        again.get().maybePromptAccessibility();
        assertNull("关过就不该再弹", latest());
        again.pause().stop().destroy();
    }

    @Test
    public void staysQuietWhenItIsAlreadyOn() {
        enableAccessibility();
        ActivityController<MainActivity> c = launchReady();
        c.get().maybePromptAccessibility();

        assertNull(latest());
        c.pause().stop().destroy();
    }

    @Test
    public void doesNotInterruptTheSettingsPage() {
        ActivityController<MainActivity> c = launchReady();
        MainActivity a = c.get();
        com.google.android.material.bottomnavigation.BottomNavigationView nav =
                a.findViewById(R.id.nav);
        nav.setSelectedItemId(R.id.nav_settings);
        ShadowLooper.idleMainLooper();
        // 启动那一拍可能已经弹过（tick 里也会检查），先清掉再看切到设置页之后
        ShadowDialog.reset();

        a.maybePromptAccessibility();
        assertNull("设置页上正是「准备检查」，别再用弹窗盖一层", latest());
        c.pause().stop().destroy();
    }

    @Test
    public void topBarNoLongerCarriesTheAccessibilityLine() {
        ActivityController<MainActivity> c = launchReady();
        MainActivity a = c.get();
        a.onResume();

        // 无障碍没开：顶部那条不显示（交给对话框），电池/通知都正常时也没有别的可说
        assertEquals(android.view.View.GONE, a.findViewById(R.id.hint_bar).getVisibility());
        assertFalse(a.nextHintKey() != null && SetupChecks.ACCESSIBILITY.equals(a.nextHintKey()));
        c.pause().stop().destroy();
    }
}
