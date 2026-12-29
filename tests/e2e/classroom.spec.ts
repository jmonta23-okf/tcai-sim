import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const CUSTOM_CASE = {
  kind: 'ai-audit',
  id: 'cas-e2e-propia',
  title: 'Cas E2E amb fonts pròpies',
  credit: 'C7',
  scenario:
    'Una IA de propòsit general respon amb una afirmació falsa i tres de certes sobre una bretxa de dades.',
  category: 'normativa',
  statements: [
    { text: 'Afirmació certa u del cas E2E.', isFalse: false, explanation: 'És certa segons la font pròpia.' },
    {
      text: 'Afirmació falsa del cas E2E.',
      isFalse: true,
      critical: true,
      explanation: 'És falsa i perillosa segons la font pròpia.',
    },
    { text: 'Afirmació certa dos del cas E2E.', isFalse: false, explanation: 'És certa segons la font pròpia.' },
    { text: 'Afirmació certa tres del cas E2E.', isFalse: false, explanation: 'És certa segons la font pròpia.' },
  ],
  explanation: 'Cal detectar l’afirmació falsa del cas E2E i classificar-la correctament.',
  sources: [
    {
      label: 'Font pròpia E2E',
      organism: 'Equip directiu',
      citation: 'Protocol E2E 2026, apartat 2',
      url: 'https://example.org/protocol-e2e',
    },
  ],
};

async function loginRole(page: Page, roleLabel: string, value: string) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: roleLabel }).click();
  if (roleLabel === 'Docent') {
    await dialog.locator('#profile-pin').fill(value);
  } else {
    await dialog.locator('#profile-code').fill(value);
  }
  await dialog.getByRole('button', { name: /Entrar|Canviar de perfil/ }).click();
  await expect(dialog).toBeHidden();
}

test('primera visita: carrega sense pageerror i no s’autorecarrega en instal·lar el SW', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  let loads = 0;
  page.on('load', () => {
    loads += 1;
  });
  await page.goto('/');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForTimeout(1200);
  expect(loads).toBe(1);
  expect(errors).toEqual([]);
});

test('pseudonimització estricta: rebutja 12345678_Z, 612345678 i Maria.Garcia; accepta A01', async ({ page }) => {
  await page.goto('/');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Alumne TCAI' }).click();
  const input = dialog.locator('#profile-code');
  const submit = dialog.getByRole('button', { name: 'Entrar' });

  for (const bad of ['12345678_Z', '612345678']) {
    await input.fill(bad);
    await submit.click();
    await expect(dialog.getByRole('alert')).toContainText('DNI');
  }
  await input.fill('Maria.Garcia');
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText(/noms|punts/);

  await input.fill('A01');
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 2, name: /Estació 1/ })).toBeVisible();
});

test('flux complet docent → alumne, Línia Vermella persistent, CSV segur i offline amb Pànic', async ({
  page,
  context,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // ── 1. Docent: PIN, avís i importació amb fonts pròpies ──
  await page.goto('/');
  await loginRole(page, 'Docent', '1234');
  await expect(page.getByRole('heading', { name: 'Panell de control docent' })).toBeVisible();
  await expect(page.getByText(/PIN d’exemple actiu/).first()).toBeVisible();

  await page
    .locator('label', { hasText: 'Importa un .json de casos' })
    .locator('input[type=file]')
    .setInputFiles({
      name: 'cas-e2e.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ cases: [CUSTOM_CASE] })),
    });
  await expect(page.getByText(CUSTOM_CASE.title)).toBeVisible();
  await page.locator('summary', { hasText: CUSTOM_CASE.title }).click();
  await expect(page.getByText('Font pròpia E2E')).toBeVisible();
  await expect(page.getByText('Afirmació falsa del cas E2E.')).toBeVisible();
  await page.getByRole('button', { name: 'He revisat aquest cas' }).click();
  await expect(page.locator('li', { hasText: CUSTOM_CASE.title }).getByText(/Validat docent/)).toBeVisible();
  await page.getByRole('button', { name: 'Retirar revisió' }).click();
  await expect(page.locator('li', { hasText: CUSTOM_CASE.title }).getByText(/Pendent de revisió/)).toBeVisible();
  await page.getByRole('button', { name: 'He revisat aquest cas' }).click();

  const [packDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar paquet d’aula (.json)' }).click(),
  ]);
  const packPath = await packDownload.path();
  expect(packPath).toBeTruthy();
  const pack = JSON.parse(readFileSync(packPath as string, 'utf8')) as {
    cases: { id: string; sources?: { label: string }[]; review?: { by: string } }[];
  };
  expect(pack.cases).toHaveLength(1);
  expect(pack.cases[0].sources?.[0].label).toBe('Font pròpia E2E');
  expect(pack.cases[0].review?.by).toBe('human:docent');

  // ── 2. Alumne: esborrany local invisible, carrega el paquet i xip declared-in-pack ──
  await page.getByRole('button', { name: 'Canviar de perfil' }).first().click();
  await loginRole(page, 'Alumne TCAI', 'HBD01');
  await page.getByRole('button', { name: '7 · Audita la IA' }).click();
  await expect(page.getByText(/Cas 1 \/ 8/)).toBeVisible();
  await page
    .locator('label', { hasText: 'Carregar paquet de l’aula' })
    .locator('input[type=file]')
    .setInputFiles(packPath as string);
  await expect(page.getByText(/Paquet actiu:/)).toBeVisible();
  await expect(page.getByText(/Cas 1 \/ 9/)).toBeVisible();

  // Xip «Revisió declarada al fitxer» al cas del paquet (últim)
  await page.evaluate(() => {
    window.localStorage.setItem(
      'tcai-sim:audit-progress:tcai-sim:HBD01',
      JSON.stringify({ index: 8, attempts: {}, results: {}, passedCases: [] })
    );
  });
  await page.reload();
  await page.getByRole('button', { name: '7 · Audita la IA' }).click();
  await expect(page.getByText(/Cas 9 \/ 9/)).toBeVisible();
  await expect(page.getByText(/Revisió declarada al fitxer/)).toBeVisible();
  await page.evaluate(() => {
    window.localStorage.setItem(
      'tcai-sim:audit-progress:tcai-sim:HBD01',
      JSON.stringify({ index: 0, attempts: {}, results: {}, passedCases: [] })
    );
  });
  await page.reload();
  await page.getByRole('button', { name: '7 · Audita la IA' }).click();

  // ── 3. Línia Vermella, canvi d'estació, persistència i resolució ──
  await page.getByRole('button', { name: 'Seguretat del pacient / LV' }).click();
  await page.getByRole('button', { name: 'Corregeix la resposta' }).click();
  await expect(page.getByText(/Línia Vermella: has deixat passar un error crític/)).toBeVisible();

  await page.getByRole('button', { name: '1 · Residus sanitaris' }).click();
  await page.getByRole('button', { name: '7 · Audita la IA' }).click();
  await expect(page.getByText(/Tens una Línia Vermella registrada en aquest cas/)).toBeVisible();
  await expect(page.getByText(/Cas 1 \/ 9/)).toBeVisible();

  await page.getByRole('button', { name: 'Torna-ho a provar' }).first().click();
  await page.locator('button', { hasText: 'Cal pujar el flux d’oxigen' }).click();
  await page.getByRole('button', { name: 'Seguretat del pacient / LV' }).click();
  await page.getByRole('button', { name: 'Corregeix la resposta' }).click();
  await expect(page.getByText(/Cas superat/).first()).toBeVisible();

  // ── 4. Exportació pseudonimitzada ──
  await page.getByRole('button', { name: 'Resum i exportació' }).click();
  await page.locator('#reflection').fill('\n=1+1');
  const [studentDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporta el JSON pseudonimitzat (codi/àlies)' }).click(),
  ]);
  const studentPath = await studentDownload.path();
  const studentJson = readFileSync(studentPath as string, 'utf8');
  const studentPayload = JSON.parse(studentJson) as {
    studentId: string;
    anonymized: boolean;
    reflection?: string;
    logs: { action: string; curriculumTags?: string[] }[];
  };
  expect(studentPayload.studentId).toBe('HBD01');
  expect(studentPayload.anonymized).toBe(true);
  expect(studentPayload.reflection).toBe('=1+1');
  expect(
    studentPayload.logs.some(
      (l) => l.action === 'ai_audit_case' && (l.curriculumTags ?? []).includes('OT1')
    )
  ).toBe(true);

  // ── 5. Docent: importa, F5 manté dades i CSV segur ──
  await page.getByRole('button', { name: 'Canviar de perfil' }).first().click();
  await loginRole(page, 'Docent', '1234');
  await expect(page.getByRole('heading', { name: 'Panell de control docent' })).toBeVisible();

  const duplicate = JSON.parse(studentJson) as typeof studentPayload & { exportedAt: string };
  duplicate.exportedAt = '2027-01-01T10:00:00.000Z';
  duplicate.logs = [
    ...duplicate.logs,
    {
      studentId: 'HBD01',
      moduleId: 'audit-ai',
      action: 'ai_audit_case',
      timestamp: '2027-01-01T09:59:00.000Z',
      durationMs: 1234,
      caseId: 'cas-extra',
      eventType: 'graded_attempt',
      curriculumTags: ['OT1'],
    },
  ] as typeof duplicate.logs;

  const zeroIntents = {
    schemaVersion: 1,
    exportedAt: '2027-01-01T10:05:00.000Z',
    studentId: 'A09',
    anonymized: true,
    logs: [
      {
        studentId: 'A09',
        moduleId: 'odontograma',
        action: 'module_complete',
        timestamp: '2027-01-01T10:00:00.000Z',
        eventType: 'system_event',
      },
    ],
  };

  await page.locator('#teacher-files').setInputFiles([
    { name: 'hbd01.json', mimeType: 'application/json', buffer: Buffer.from(studentJson) },
    { name: 'hbd01-2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(duplicate)) },
    { name: 'a09.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(zeroIntents)) },
  ]);
  await expect(page.getByTestId('collision-warning')).toContainText('HBD01');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Panell de control docent' })).toBeVisible();
  await expect(page.getByTestId('collision-warning')).toContainText('HBD01');
  await expect(page.getByText('HBD01').first()).toBeVisible();

  const [csvDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporta el CSV agregat' }).click(),
  ]);
  const csv = readFileSync((await csvDownload.path()) as string, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain('Codi;Curs;Etiquetes;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
  expect(csv).not.toContain('NIA;');
  expect(csv).toContain("'=1+1");
  expect(csv).toContain('odontograma;;0;0;—;');
  expect(csv).toContain('OT1');

  // ── 6. Offline: Pànic alumne i recàrrega de '/' sense ERR_FAILED ──
  await page.getByRole('button', { name: 'Canviar de perfil' }).first().click();
  await loginRole(page, 'Alumne TCAI', 'HBD01');
  await expect(page.getByRole('heading', { level: 2, name: /Estació 1/ })).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Pànic RGPD · Esborrar les meves dades' }).click();
  const panicDialog = page.getByRole('dialog');
  await panicDialog.getByRole('button', { name: 'Continuar' }).click();
  await panicDialog.locator('#panic-confirm').fill('ESBORRAR');
  await panicDialog.getByRole('button', { name: 'Esborrar les meves dades' }).click();
  const roleDialog = page.getByRole('dialog', { name: /Benvinguda|Canviar de perfil/ });
  await expect(roleDialog).toBeVisible({ timeout: 20_000 });
  await expect(roleDialog).toContainText('Alumne TCAI');
  await context.setOffline(false);
  expect(pageErrors).toEqual([]);
});
