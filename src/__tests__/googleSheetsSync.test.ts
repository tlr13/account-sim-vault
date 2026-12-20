import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSampleVault } from '../data/sampleData';
import {
  buildPairingUrl,
  LEGACY_SOCIAL_ASSET_TYPE,
  parsePairingHash,
  parsePulledGoogleSheetsVault,
  prepareVaultForGoogleSheetsPush,
  pullVaultFromGoogleSheets,
  pushVaultToGoogleSheets,
  testGoogleSheetsConnection,
} from '../services/storage/GoogleSheetsStorageProvider';
import {
  getDefaultSyncSettings,
  setGSheetsNativeSocials,
  setSocialsSyncedOnce,
} from '../services/storage/LocalStorageProvider';

describe('GoogleSheetsStorageProvider & QR Pairing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setGSheetsNativeSocials(false);
    setSocialsSyncedOnce(false);
  });

  const sampleConfig = {
    scriptUrl: 'https://script.google.com/macros/s/AKfycb_test_deploy/exec',
    apiKey: '123456',
    autoSync: true,
    autoPull: true,
  };

  it('pings Apps Script Web App with action=ping and api key', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          spreadsheetName: 'AccVault - Peta Akun Email & Kartu SIM',
        }),
        { status: 200 }
      )
    );

    const msg = await testGoogleSheetsConnection(sampleConfig);
    expect(msg).toContain('AccVault - Peta Akun Email & Kartu SIM');
    const calledUrl = String(fetchMock.mock.calls[0][0]);
    expect(calledUrl).toContain('action=ping');
    expect(calledUrl).toContain('key=123456');
  });

  it('pulls vault data and normalizes phone leading zero and account fields', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          spreadsheetName: 'AccVault Sheet',
          vault: {
            phoneNumbers: [
              {
                id: 'sim_1',
                provider: 'Telkomsel',
                phoneNumber: '82322362446',
                label: 'Utama',
                simType: 'SIM Fisik',
                deviceSlot: '',
                usagePurpose: '',
                noExpiry: false,
                activeUntil: '2026-12-13',
                graceUntil: '',
                renewalTip: '',
                linkedServices: [],
                manualStatus: 'Active',
                tags: [],
                customFields: [],
                notes: '',
                updatedAt: '2026-11-23T00:00:00Z',
              },
            ],
            googleAccounts: [
              {
                id: 'acc_1',
                email: 'demo@gmail.com',
                quickSubNeedsCancel: true,
              },
            ],
          },
        }),
        { status: 200 }
      )
    );

    const res = await pullVaultFromGoogleSheets(sampleConfig);
    expect(res.vault.phoneNumbers[0].phoneNumber).toBe('082322362446');
    expect(res.vault.googleAccounts[0].email).toBe('demo@gmail.com');
    expect(res.vault.googleAccounts[0].quickSubNeedsCancel).toBe(true);
    expect(res.vault.googleAccounts[0].tags).toEqual([]);
  });

  it('pushes vault using CORS-safe text/plain POST content-type', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          spreadsheetName: 'AccVault Sheet',
          updatedAt: '2026-11-23T12:00:00Z',
        }),
        { status: 200 }
      )
    );

    const vault = buildSampleVault();
    const res = await pushVaultToGoogleSheets(sampleConfig, vault);
    expect(res.spreadsheetName).toBe('AccVault Sheet');

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe(
      'text/plain;charset=utf-8'
    );
    const sentBody = JSON.parse(String(init.body));
    expect(sentBody.action).toBe('push');
    expect(sentBody.key).toBe('123456');
    expect(sentBody.vault.googleAccounts.length).toBe(vault.googleAccounts.length);
  });

  it('encodes and decodes QR pairing URLs cleanly for Google Sheets mode', () => {
    const settings = getDefaultSyncSettings();
    settings.mode = 'gsheets';
    settings.gsheets.scriptUrl = sampleConfig.scriptUrl;
    settings.gsheets.apiKey = 'pin999';

    const pairUrl = buildPairingUrl(settings, 'https://tlr13.github.io/account-sim-vault/');
    expect(pairUrl).toContain('#pair=');

    const parsed = parsePairingHash(new URL(pairUrl).hash);
    expect(parsed?.mode).toBe('gsheets');
    expect(parsed?.gsheets?.scriptUrl).toBe(sampleConfig.scriptUrl);
    expect(parsed?.gsheets?.apiKey).toBe('pin999');
  });

  it('mirrors multi-platform socialAccounts via Other_Assets bridge for legacy Code.gs and extracts them cleanly', () => {
    const base = buildSampleVault();
    const realOther = {
      id: 'oth_real_1',
      accountId: 'acc_1',
      assetType: 'Domain',
      title: 'imungclip.com',
      identifier: 'cloudflare',
      url: 'https://imungclip.com',
      tags: ['domain'],
      customFields: [],
      notes: 'Domain utama',
      updatedAt: '2026-12-20T00:00:00Z',
    };
    const vaultWithSocials = {
      ...base,
      otherAssets: [realOther],
      socialAccounts: [
        {
          id: 'soc_imung',
          platform: 'Instagram, YouTube, TikTok, Facebook Page',
          platforms: ['Instagram', 'YouTube', 'TikTok', 'Facebook Page'],
          username: 'imungclip',
          email: 'demo@gmail.com',
          accountId: 'acc_1',
          profileUrl: 'https://instagram.com/imungclip',
          notes: 'Akun konten klip utama',
          updatedAt: '2026-12-20T01:00:00Z',
        },
        {
          id: 'soc_no_user',
          platform: 'X / Twitter',
          platforms: ['X / Twitter'],
          username: '',
          email: 'alt@gmail.com',
          accountId: '',
          profileUrl: '',
          notes: 'Belum set handle',
          updatedAt: '2026-12-20T01:05:00Z',
        },
      ],
    };

    const legacyPayload = prepareVaultForGoogleSheetsPush(vaultWithSocials, false);
    expect(legacyPayload.otherAssets).toHaveLength(3);
    expect(
      legacyPayload.otherAssets.filter((o) => o.assetType === LEGACY_SOCIAL_ASSET_TYPE)
    ).toHaveLength(2);

    // Simulate legacy Code.gs dropping `socialAccounts` and returning only `otherAssets`
    const parsed = parsePulledGoogleSheetsVault({
      googleAccounts: legacyPayload.googleAccounts,
      phoneNumbers: legacyPayload.phoneNumbers,
      otherAssets: legacyPayload.otherAssets,
    });

    expect(parsed.hasSocialAccountsField).toBe(false);
    expect(parsed.hasBridgedSocials).toBe(true);
    expect(parsed.vault.otherAssets).toEqual([realOther]);
    expect(parsed.vault.socialAccounts).toHaveLength(2);
    expect(parsed.vault.socialAccounts[0]).toMatchObject({
      id: 'soc_imung',
      username: 'imungclip',
      platform: 'Instagram, YouTube, TikTok, Facebook Page',
      platforms: ['Instagram', 'YouTube', 'TikTok', 'Facebook Page'],
      email: 'demo@gmail.com',
      accountId: 'acc_1',
      profileUrl: 'https://instagram.com/imungclip',
      notes: 'Akun konten klip utama',
    });
    expect(parsed.vault.socialAccounts[1]).toMatchObject({
      id: 'soc_no_user',
      username: '',
      platform: 'X / Twitter',
      platforms: ['X / Twitter'],
      email: 'alt@gmail.com',
    });
  });

  it('migrates bridged socials seamlessly once Code.gs adds native Social_Accounts support', () => {
    const base = buildSampleVault();
    const vaultWithSocial = {
      ...base,
      otherAssets: [],
      socialAccounts: [
        {
          id: 'soc_imung',
          platform: 'Instagram, TikTok',
          platforms: ['Instagram', 'TikTok'],
          username: 'imungclip',
          email: 'demo@gmail.com',
          accountId: 'acc_1',
          profileUrl: '',
          notes: '',
          updatedAt: '2026-12-20T02:00:00Z',
        },
      ],
    };

    const legacyPayload = prepareVaultForGoogleSheetsPush(vaultWithSocial, false);

    // Upgraded Code.gs initially returns empty `socialAccounts: []` while bridged row still lives in Other_Assets
    const migratedPull = parsePulledGoogleSheetsVault({
      socialAccounts: [],
      otherAssets: legacyPayload.otherAssets,
    });
    expect(migratedPull.hasSocialAccountsField).toBe(true);
    expect(migratedPull.hasBridgedSocials).toBe(true);
    expect(migratedPull.vault.socialAccounts).toHaveLength(1);
    expect(migratedPull.vault.socialAccounts[0].username).toBe('imungclip');
    expect(migratedPull.vault.otherAssets).toEqual([]);

    // Next push with supportsNativeSocials = true strips bridge rows out of Other_Assets
    const nativePayload = prepareVaultForGoogleSheetsPush(
      {
        ...migratedPull.vault,
        otherAssets: legacyPayload.otherAssets,
      },
      true
    );
    expect(nativePayload.socialAccounts).toHaveLength(1);
    expect(nativePayload.otherAssets).toEqual([]);
  });

  it('round-trips PC push -> legacy Code.gs -> HP pull without Code.gs redeploy', async () => {
    let legacySheetOtherAssets: unknown[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      if (init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        // Legacy Code.gs ignores body.vault.socialAccounts and only stores otherAssets
        legacySheetOtherAssets = body.vault.otherAssets;
        return new Response(
          JSON.stringify({
            ok: true,
            spreadsheetName: 'AccVault Sheet',
            updatedAt: '2026-12-20T03:00:00Z',
          }),
          { status: 200 }
        );
      }
      // Legacy Code.gs GET pull omits socialAccounts field
      return new Response(
        JSON.stringify({
          ok: true,
          spreadsheetName: 'AccVault Sheet',
          vault: {
            googleAccounts: [],
            phoneNumbers: [],
            otherAssets: legacySheetOtherAssets,
          },
        }),
        { status: 200 }
      );
    });

    const pcVault = {
      ...buildSampleVault(),
      otherAssets: [],
      socialAccounts: [
        {
          id: 'soc_pc_1',
          platform: 'Instagram, YouTube, TikTok, Facebook Page',
          platforms: ['Instagram', 'YouTube', 'TikTok', 'Facebook Page'],
          username: 'imungclip',
          email: 'owner@gmail.com',
          accountId: 'acc_1',
          profileUrl: '',
          notes: 'Dari PC',
          updatedAt: '2026-12-20T03:00:00Z',
        },
      ],
    };

    // PC pushes to legacy Code.gs
    await pushVaultToGoogleSheets(sampleConfig, pcVault);

    // HP pulls from legacy Code.gs
    const hpPull = await pullVaultFromGoogleSheets(sampleConfig);
    expect(hpPull.hasBridgedSocials).toBe(true);
    expect(hpPull.vault.otherAssets).toEqual([]);
    expect(hpPull.vault.socialAccounts).toHaveLength(1);
    expect(hpPull.vault.socialAccounts[0].username).toBe('imungclip');
    expect(hpPull.vault.socialAccounts[0].platforms).toEqual([
      'Instagram',
      'YouTube',
      'TikTok',
      'Facebook Page',
    ]);
  });
});

