import { expectTranslatedText } from './support/assertions';
import { expect, test } from './support/test';

const result = {
  campaignYear: 2026,
  fairgateAvailable: true,
  client: { firstName: 'Jane', lastName: 'Doe' },
  order: {
    id: 'order-12',
    year: 2026,
    orderNumber: 12,
    status: 'ready_for_pickup',
    deliveryStatus: 'ready',
    items: [
      {
        id: 'item-1',
        itemNumber: 1,
        category: 'gift',
        currentTitle: 'Coat',
        currentDescription: 'A warm coat',
        publicationStatus: 'approved',
        fulfillmentStatus: 'received',
        receivedAt: '2026-12-01 10:00:00',
      },
    ],
  },
};

async function persistRole(page: import('@playwright/test').Page, group: string): Promise<void> {
  await page.addInitScript(
    (group) =>
      localStorage.setItem(
        'gaerngschee.auth',
        JSON.stringify({
          userId: 'staff-1',
          group,
          email: `${group}@example.com`,
          fairgateUserExists: null,
          childrenCount: null,
          adultsCount: null,
          salutation: null,
        }),
      ),
    group,
  );
}

test.describe('Pickup route', () => {
  for (const group of ['user', 'admin']) {
    test(`allows ${group} to look up a wish list`, async ({ page }) => {
      await persistRole(page, group);
      await page.route('http://localhost:8083/user/pickups/12', async (route) => {
        await route.fulfill({ json: result });
      });

      await page.goto('/user/pickups');
      await page.getByRole('textbox').fill('12');
      await page.locator('form').getByRole('button').click();

      await expectTranslatedText(
        page.getByRole('heading', { level: 2 }),
        'app.pickup.orderHeading',
      );
      await expect(page.getByText('Jane Doe')).toBeVisible();
      await expect(page.getByText('A warm coat')).toBeVisible();
    });
  }

  test('shows a central information message when Fairgate is unavailable', async ({ page }) => {
    await persistRole(page, 'user');
    await page.route('http://localhost:8083/user/pickups/12', async (route) => {
      await route.fulfill({
        json: {
          ...result,
          fairgateAvailable: false,
          client: { firstName: null, lastName: null },
        },
      });
    });

    await page.goto('/user/pickups');
    await page.getByRole('textbox').fill('12');
    await page.locator('form').getByRole('button').click();

    await expectTranslatedText(page.getByRole('alert'), 'app.pickup.fairgateUnavailableTitle');
    await expect(page.getByText('A warm coat')).toBeVisible();
  });

  test('confirms complete delivery and updates the displayed status', async ({ page }) => {
    await persistRole(page, 'user');
    await page.route('http://localhost:8083/user/pickups/12', async (route) => {
      await route.fulfill({ json: result });
    });
    await page.route('http://localhost:8083/user/pickups/12/deliver', async (route) => {
      await route.fulfill({ json: { deliveryStatus: 'delivered', mailStatus: 'sent' } });
    });

    await page.goto('/user/pickups');
    await page.getByRole('textbox').fill('12');
    await page.locator('form').getByRole('button').click();
    await page.getByRole('button', { name: 'Ausliefern' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ausliefern' }).click();

    await expectTranslatedText(
      page.getByText(/Auslieferungsstatus:/),
      'app.pickup.statuses.delivered',
    );
    await expectTranslatedText(page.getByRole('status'), 'app.pickup.alreadyDelivered');
  });

  test('allows only an admin to undo a delivery and then deliver again', async ({ page }) => {
    await persistRole(page, 'admin');
    await page.route('http://localhost:8083/user/pickups/12', async (route) => {
      await route.fulfill({
        json: {
          ...result,
          order: { ...result.order, deliveryStatus: 'delivered' },
        },
      });
    });
    await page.route('http://localhost:8083/user/pickups/12/undo', async (route) => {
      await route.fulfill({ json: { deliveryStatus: 'ready' } });
    });

    await page.goto('/user/pickups');
    await page.getByRole('textbox').fill('12');
    await page.locator('form').getByRole('button').click();
    await page.getByRole('button', { name: /Auslieferung rückgängig/i }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Auslieferung rückgängig/i })
      .click();

    await expectTranslatedText(page.getByText(/Auslieferungsstatus:/), 'app.pickup.statuses.ready');
    await expect(page.getByRole('button', { name: 'Ausliefern' })).toBeVisible();
  });
});
