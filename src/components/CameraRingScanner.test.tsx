import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CameraRingScanner } from './CameraRingScanner';

describe('CameraRingScanner', () => {
  it('explains when camera capture is unavailable', async () => {
    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    render(<CameraRingScanner onMeasure={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Camera ဖွင့်မည်' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Camera API');
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: originalMediaDevices });
  });

  it('explains that the scanner can be used without printing a marker', () => {
    render(<CameraRingScanner onMeasure={vi.fn()} />);
    expect(screen.getByText(/ပရင့် Marker မလိုသော Ring Scanner/)).toBeInTheDocument();
  });

  it('does not provide a measurement before a photo has been captured', () => {
    render(<CameraRingScanner onMeasure={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'ဤ Size ကို တွက်ချက်ရန်' })).not.toBeInTheDocument();
  });
});
