# Ring sizing workflow

## Displayed measurements

For ring measurements the sizing screen displays inner diameter and calculated inner circumference in mm, cm, and inches, plus Myanmar ruler subdivisions (လက်မ၊ ပဲ၊ ပြား). US size, Myanmar MM Size, and ISO circumference designation are shown together.

## Myanmar MM Size reference

The Myanmar MM Size 1–32 reference table is transcribed from the published U Hton Goldsmith & Jewellery ring chart. That chart labels the local column “MM Size” and includes UK, USA/Canada, diameter, and circumference columns. The chart's own accompanying guide recommends measuring the existing ring's inner diameter for better accuracy.

Reference: https://www.uhtongoldsmith.com/howtomeasureringsize/ (ring-size chart image linked from the article).

The size number is a chart match, not a universal statutory standard. Always confirm the seller/workshop's chart for made-to-order work. The app uses the chart's inner-diameter column to select the closest MM Size and independently calculates circumference from the measured diameter.

## Legacy phone-screen physical ring gauge (removed)

This legacy duplicate gauge has been removed from the active app flow in favour of the marker-optional camera scanner and manual measurement fallback. The former implementation worked as a physical overlay, not camera/AI measurement. Its historical calibration workflow was:

1. Place a physical ruler against the displayed 10 mm calibration line.
2. Adjust the pixels-per-mm slider until the displayed line measures exactly 10 mm on that phone.
3. Confirm calibration.
4. Place the sample ring flat on the screen and adjust the displayed inner circle until it matches the ring's inner edge.
5. Confirm to transfer the diameter into the standard sizing result.

Calibration is invalidated if the user changes display zoom, browser zoom, screen resolution, or device. Do not claim laboratory accuracy: protect the screen from metal contact and verify valuable or tight-tolerance rings with a ring mandrel / physical ring gauge. The control is deliberately manual because a plain browser cannot infer physical display dimensions reliably across devices.

## Limitations

- Existing US size chart values are approximate nominal diameters.
- Myanmar MM Size is based on a published jeweller chart, not a government standard.
- The phone gauge does not use camera vision or automatically detect the ring edge; the user aligns it manually.
- A physical ring mandrel remains the final workshop verification method.


## Simplified sizing screen

The duplicate on-screen physical ring gauge has been removed from the active sizing workflow. Ring sizing now prioritizes the marker-optional camera scanner, with manual metric/imperial/Myanmar ruler entry retained as a fallback. Bangle measurement remains in the same screen. Engineering calculators are accessed from their dedicated workshop/engineering areas rather than being embedded in the sizing screen.
