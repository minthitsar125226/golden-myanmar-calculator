import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalculatorScreen } from './CalculatorScreen';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CalculatorScreen purity pricing', () => {
  it('uses the latest 16-pae base quote and scales every selected purity proportionally', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        result: 1,
        data: { gold: [
          { series: { code: '16peye', quote_currency: 'MMK' }, quote: { recorded_at: new Date().toISOString(), buy: '10800000', sell: '10900000', source: 'SetLive' }, stale: false },
          { series: { code: '15peye', quote_currency: 'MMK' }, quote: { recorded_at: new Date().toISOString(), buy: '10100000', sell: '10200000', source: 'SetLive' }, stale: false },
        ] },
      }),
    }));
    render(<CalculatorScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'ဆိုင်က ရွှေရောင်းဈေး' }));
    const puritySelects = screen.getAllByRole('combobox');
    fireEvent.change(puritySelects[0], { target: { value: '15' } });
    expect((await screen.findAllByText('10,218,750 ကျပ်')).length).toBeGreaterThanOrEqual(1);
    fireEvent.change(puritySelects[0], { target: { value: '14.2' } });
    expect(await screen.findAllByText(/၁၆ ပဲရည် အခြေခံဈေးမှ 14.2 ပဲရည်/)).toHaveLength(1);
  });
});

describe('CalculatorScreen numeric input focus', () => {
  it('never falls back to an older fresh quote when the newest quote is marked stale', async () => {
    const olderFreshTimestamp = new Date(Date.now() - 60_000).toISOString();
    const newestStaleTimestamp = new Date().toISOString();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        result: 1,
        data: [
          {
            series: { kind: 'myanmar_gold', code: '16peye', quote_currency: 'MMK' },
            quote: { recorded_at: olderFreshTimestamp, buy: '10410000', sell: '10510000', source: 'SetLive' },
            stale: false,
          },
          {
            series: { kind: 'myanmar_gold', code: '16peye', quote_currency: 'MMK' },
            quote: { recorded_at: newestStaleTimestamp, buy: '10810000', sell: '10910000', source: 'SetLive' },
            stale: true,
          },
        ],
      }),
    }));
    render(<CalculatorScreen />);
    expect(await screen.findByText(/ဈေးဟောင်း\/တွက်ချက်ရာတွင် အသုံးမပြု/)).toBeInTheDocument();
    expect(screen.getByText(/လက်ရှိအသုံးပြုနိုင်သော ၁၆ ပဲရည် ရည်ညွှန်းဈေး မရရှိသေးပါ/)).toBeInTheDocument();
    expect(screen.getAllByText(/မရရှိသေးပါ/).length).toBeGreaterThan(0);
  });

  it('keeps the active manual price field focused after each keystroke', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        result: 1,
        data: [
          { series: { code: '16peye', quote_currency: 'MMK' }, quote: { recorded_at: new Date().toISOString(), buy: '10800000', sell: '10900000', source: 'SetLive' }, stale: false },
          { series: { code: '15peye', quote_currency: 'MMK' }, quote: { recorded_at: new Date().toISOString(), buy: '10100000', sell: '10200000', source: 'SetLive' }, stale: false },
        ],
      }),
    }));
    render(<CalculatorScreen />);

    fireEvent.click(screen.getByRole('button', { name: 'ကိုယ်တိုင်ဈေးထည့်မည်' }));
    const priceInput = screen.getByPlaceholderText('10900000');
    expect(priceInput).toHaveAttribute('min', '0');
    priceInput.focus();
    fireEvent.change(priceInput, { target: { value: '1' } });

    expect(document.activeElement).toBe(priceInput);
    fireEvent.change(priceInput, { target: { value: '12' } });
    expect(document.activeElement).toBe(priceInput);
    fireEvent.change(priceInput, { target: { value: '123' } });
    expect(document.activeElement).toBe(priceInput);
    expect(priceInput).toHaveValue(123);
  });

  it('shows separate domestic buy and sell quotes and allows selecting either side', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        result: 1,
        data: [{
          series: { code: '16peye', quote_currency: 'MMK' },
          quote: { recorded_at: new Date().toISOString(), buy: '10800000', sell: '10900000', source: 'SetLive' },
          stale: false,
        }],
      }),
    }));
    render(<CalculatorScreen />);

    expect(await screen.findAllByText('10,800,000 ကျပ်')).not.toHaveLength(0);
    expect(screen.getAllByText('10,900,000 ကျပ်').length).toBeGreaterThan(0);
    const buySideButton = screen.getAllByRole('button', { name: 'ဆိုင်က ရွှေဝယ်ဈေး' })[0];
    fireEvent.click(buySideButton);
    expect(buySideButton).toHaveAttribute('aria-pressed', 'true');
  });
});

  it('treats manual input as a 16-pae base and updates the selected grade price immediately', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ result: 1, data: { gold: [
        { series: { code: '16peye', quote_currency: 'MMK' }, quote: { recorded_at: new Date().toISOString(), buy: '10800000', sell: '10900000' }, stale: false },
      ] } }),
    }));
    render(<CalculatorScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'ဆိုင်က ရွှေရောင်းဈေး' }));
    fireEvent.click(screen.getByRole('button', { name: 'ကိုယ်တိုင်ဈေးထည့်မည်' }));
    fireEvent.change(screen.getByPlaceholderText('10900000'), { target: { value: '12000000' } });
    expect(screen.getAllByText('12,000,000 ကျပ်').length).toBeGreaterThanOrEqual(2);
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: '15' } });
    expect(screen.getAllByText('11,250,000 ကျပ်').length).toBeGreaterThanOrEqual(2);
  });

describe('CalculatorScreen menu scope', () => {
  it('does not include ring or bangle sizing tools', () => {
    render(<CalculatorScreen />);
    expect(screen.queryByRole('button', { name: /လက်စွပ်\/ကောက်|လက်စွပ်|လက်ကောက်/ })).not.toBeInTheDocument();
  });

  it('clarifies that gemstone mass conversion is not a gemstone valuation', () => {
    render(<CalculatorScreen />);
    fireEvent.click(screen.getByRole('button', { name: /စိန်\/ကျောက်/ }));
    fireEvent.change(screen.getByPlaceholderText('1.5'), { target: { value: '1' } });
    expect(screen.getByText(/ကျောက်၏တန်ဖိုး၊ ရွှေသန့်စင်မှု သို့မဟုတ် ရွှေဈေးနှုန်းကို မဆိုလိုပါ/)).toBeInTheDocument();
  });
});
