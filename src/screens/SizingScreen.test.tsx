import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SizingScreen } from './SizingScreen';

describe('SizingScreen measurement integration', () => {
  it('converts a metric ring diameter and shows the nearest US size', () => {
    render(<SizingScreen />);
    expect(screen.getAllByText('US 7').length).toBeGreaterThan(0);
    expect(screen.getByText('17.300 mm')).toBeInTheDocument();
    expect(screen.getByText('ISO 8653: 54 mm')).toBeInTheDocument();
  });

  it('accepts Myanmar ruler input using pae and pyar as length subdivisions', () => {
    render(<SizingScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'မြန်မာပေတံ' }));
    fireEvent.change(screen.getByLabelText('လက်မ'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('ပဲ'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('ပြား'), { target: { value: '2' } });
    expect(screen.getByText('83.344 mm')).toBeInTheDocument();
    expect(screen.getAllByText('US 7').length).toBeGreaterThan(0);
  });

  it('converts a measured circumference into an inner diameter for bangles', () => {
    render(<SizingScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'လက်ကောက်' }));
    fireEvent.click(screen.getByRole('button', { name: 'ပတ်လည်အရှည် (Circumference)' }));
    fireEvent.change(screen.getByLabelText(/ပတ်လည်အရှည်.*mm/), { target: { value: '188.49556' } });
    expect(screen.getAllByText('60.000 mm').length).toBeGreaterThan(0);
  });

  it('switches to inch input and displays metric equivalents', () => {
    render(<SizingScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Imperial (in)' }));
    expect(screen.getByText('17.300 mm')).toBeInTheDocument();
  });
  it('shows Myanmar Asian size and all Myanmar ruler subdivisions with international units', () => {
    render(<SizingScreen />);
    expect(screen.getByText('Asian / မြန်မာသုံး 14')).toBeInTheDocument();
    expect(screen.getByText('အတိုင်းအတာအားလုံး')).toBeInTheDocument();
    expect(screen.getByText(/လက်မ.*ပဲ.*ပြား/)).toBeInTheDocument();
  });

  it('selects a Myanmar Asian ring size and recalculates the physical dimensions', () => {
    render(<SizingScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Asian 16/ }));
    expect(screen.getByText('18.143 mm')).toBeInTheDocument();
    expect(screen.getByText('Asian / မြန်မာသုံး 16')).toBeInTheDocument();
  });

  it('requires screen calibration before confirming the phone ring gauge', () => {
    render(<SizingScreen />);
    const confirm = screen.getByRole('button', { name: 'ဒီအရွယ်အစားဖြင့် ကွင်းဆိုဒ်တွက်မည်' });
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Calibration ပြီးပါပြီ' }));
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(screen.getByText('17.300 mm')).toBeInTheDocument();
  });

});
