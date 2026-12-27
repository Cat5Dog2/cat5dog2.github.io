import { test, expect } from '@playwright/test';

/**
 * 作品の見せ方のテスト。
 * 読み手が作品の画面・用途・実装や設計の入口へ早くたどり着けること、
 * デモは限定公開と案内し、直接のリンクを載せないこと、
 * 作品ページの冒頭の入口や目次が壊れていないことを検証する。
 */
const projectPages = [
  '/projects/pet-health-management/',
  '/projects/web-writing-tool/',
  '/projects/handmade-item-management/',
  '/projects/seo-intelligence-platform/',
];

const demoLabel = '限定公開';
const demoNote = 'デモは限定公開です。ご覧いただく方には個別にご案内しています。';

test.describe('トップページの制作実績', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('全作品のカードに画面・用途・デモの公開状態・詳細への導線がある', async ({ page }) => {
    const cards = page.locator('#projects .project-card');

    await expect(cards).toHaveCount(projectPages.length);
    for (const card of await cards.all()) {
      await expect(card.locator('.project-thumb')).toBeVisible();
      await expect(card.locator('.project-card__category')).not.toBeEmpty();
      await expect(card.locator('.access-badge')).toHaveText(demoLabel);
      await expect(card.getByText('詳細を見る')).toBeVisible();
    }
  });

  test('カードの画面キャプチャを読み込める', async ({ page }) => {
    const images = page.locator('#projects .project-thumb img');

    await expect(images.first()).toBeAttached();
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    }
  });

  test('ナビゲーションに同じ内容の作品一覧を重複して載せない', async ({ page }) => {
    await expect(page.getByRole('link', { name: 'All Projects' })).toHaveCount(0);
  });

  test('ページが横にはみ出さない', async ({ page }) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('作品ページの冒頭', () => {
  for (const path of projectPages) {
    test(`${path} はGitHub・設計資料の入口とデモの公開状態を最初の画面に表示する`, async ({ page }) => {
      await page.goto(path);

      const hero = page.locator('.project-hero');
      for (const name of ['GitHub', '設計資料']) {
        const link = hero.getByRole('link', { name, exact: true });
        await expect(link).toBeInViewport();
        await expect(link).toHaveAttribute('href', /^https:\/\/github\.com\/Cat5Dog2\//);
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', /noreferrer/);
      }

      await expect(hero.locator('.access-badge')).toHaveText(demoLabel);
      await expect(hero.getByText(demoNote)).toBeInViewport();
    });

    test(`${path} の本文にある外部リンクはGitHubだけで、デモへ直接リンクしない`, async ({ page }) => {
      await page.goto(path);

      // 「//」で始まるリンクも見落とさないよう、属性の文字列ではなくブラウザが解決したURLで判定する
      const externalHosts = await page.locator('main a[href]').evaluateAll((anchors) =>
        anchors
          .map((anchor) => new URL((anchor as HTMLAnchorElement).href))
          .filter((url) => url.protocol.startsWith('http') && url.origin !== location.origin)
          .map((url) => url.hostname),
      );

      expect(new Set(externalHosts)).toEqual(new Set(['github.com']));
    });

    test(`${path} の目次は本文の見出しへ移動できる`, async ({ page }) => {
      await page.goto(path);

      const toc = page.locator('.project-toc');
      await toc.locator('summary').click();

      const links = toc.getByRole('link');
      await expect(links.first()).toBeVisible();

      const targets = await links.evaluateAll((anchors) =>
        anchors.map((anchor) => decodeURIComponent(anchor.getAttribute('href')!.slice(1))),
      );
      for (const id of targets) {
        await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
      }

      await links.last().click();
      await expect(page.locator(`[id="${targets.at(-1)}"]`)).toBeInViewport();
    });
  }
});
