import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CalculatorScreen } from './CalculatorScreen';

describe('CalculatorScreen numeric input focus', () => {
  it('keeps the active number field focused after each keystroke', () => {
    render(<CalculatorScreen />);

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
});
