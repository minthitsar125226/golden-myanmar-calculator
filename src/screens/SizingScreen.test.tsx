import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SizingScreen } from './SizingScreen';

describe('SizingScreen measurement integration', () => {
  it('uses manual sizing inputs and does not render the removed camera scanner', () => {
    render(<SizingScreen />);
    expect(screen.getByLabelText(/အတွင်းအချင်း.*mm/)).toBeInTheDocument();
    expect(screen.queryByText(/Marker မလိုသော Ring Scanner/)).not.toBeInTheDocument();
  });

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
  it('shows Myanmar MM size and all Myanmar ruler subdivisions with international units', () => {
    render(<SizingScreen />);
    expect(screen.getByText('မြန်မာ MM Size 14')).toBeInTheDocument();
    expect(screen.getByText('အတိုင်းအတာအားလုံး')).toBeInTheDocument();
    expect(screen.getAllByText(/လက်မ.*ပဲ.*ပြား/).length).toBeGreaterThan(0);
  });

  it('selects a Myanmar MM ring size and recalculates the physical dimensions', () => {
    render(<SizingScreen />);
    fireEvent.click(screen.getByRole('button', { name: /MM 16/ }));
    expect(screen.getByText('17.830 mm')).toBeInTheDocument();
    expect(screen.getByText('မြန်မာ MM Size 16')).toBeInTheDocument();
  });

  it('preserves the same physical measurement when switching metric and imperial units', () => {
    render(<SizingScreen />);
    fireEvent.change(screen.getByLabelText(/အတွင်းအချင်း.*mm/), { target: { value: '18' } });
    fireEvent.click(screen.getByRole('button', { name: 'Imperial (in)' }));
    expect(screen.getByLabelText(/အတွင်းအချင်း.*inch/)).toHaveValue(0.70866142);
    expect(screen.getByText('18.000 mm')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Metric (mm)' }));
    expect(screen.getByLabelText(/အတွင်းအချင်း.*mm/)).toHaveValue(18);
    expect(screen.getByText('18.000 mm')).toBeInTheDocument();
  });

  it('warns when the measured ring diameter is outside the available size charts', () => {
    render(<SizingScreen />);
    fireEvent.change(screen.getByLabelText(/အတွင်းအချင်း.*mm/), { target: { value: '30' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/ဇယားအတိုင်းအတာပြင်ပ/);
  });

  it('keeps the selected Myanmar MM size after switching measurement units', () => {
    render(<SizingScreen />);
    fireEvent.click(screen.getByRole('button', { name: /MM 16/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Imperial (in)' }));
    expect(screen.getByText('17.830 mm')).toBeInTheDocument();
    expect(screen.getByLabelText(/အတွင်းအချင်း.*inch/)).toHaveValue(0.7019685);
  });
});
