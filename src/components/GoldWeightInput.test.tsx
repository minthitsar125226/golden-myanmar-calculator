import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useState } from 'react';
import { GoldWeightInput } from './GoldWeightInput';
import { emptyWeight, type GoldWeight } from '@/lib/goldUtils';

function ControlledGoldWeightInput() {
  const [weight, setWeight] = useState<GoldWeight>(emptyWeight());
  return <GoldWeightInput value={weight} onChange={setWeight} label="ရွှေအလေးချိန်" />;
}

describe('GoldWeightInput focus behavior', () => {
  it('appends custom keypad digits once per tap', () => {
    render(<ControlledGoldWeightInput />);
    const kyatInput = screen.getAllByPlaceholderText('0')[0];
    kyatInput.focus();
    fireEvent.focus(kyatInput);

    fireEvent.click(screen.getByRole('button', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));

    expect(kyatInput).toHaveValue(12);
  });

  it('keeps the selected unit field focused when its value changes', () => {
    render(<ControlledGoldWeightInput />);
    const kyatInput = screen.getAllByPlaceholderText('0')[0];

    kyatInput.focus();
    fireEvent.change(kyatInput, { target: { value: '1' } });

    expect(document.activeElement).toBe(kyatInput);
    expect(kyatInput).toHaveValue(1);
  });

  it('accepts a decimal fraction beginning with a decimal point', () => {
    render(<ControlledGoldWeightInput />);
    const pointInput = screen.getAllByPlaceholderText('0')[3];
    pointInput.focus();
    fireEvent.focus(pointInput);

    fireEvent.click(screen.getByRole('button', { name: '.' }));
    fireEvent.click(screen.getByRole('button', { name: '5' }));

    expect(pointInput).toHaveValue(0.5);
  });
});
