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
  it('keeps the selected unit field focused when its value changes', () => {
    render(<ControlledGoldWeightInput />);
    const kyatInput = screen.getAllByPlaceholderText('0')[0];

    kyatInput.focus();
    fireEvent.change(kyatInput, { target: { value: '1' } });

    expect(document.activeElement).toBe(kyatInput);
    expect(kyatInput).toHaveValue(1);
  });
});
