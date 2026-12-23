# Colab Notebook Setup

This repository provides a Python training script. This file is a Colab starter, not a completed training run.

## Before running
Upload a ZIP containing:
- `manifest.csv` with columns `image_path,ring_id,inner_diameter_mm`
- `images/` with all referenced image files

Use real, independently measured inner diameter labels. Keep photos of the same physical ring under one ring_id. Never split the same ring across train/validation/test.

## Recommended Colab workflow
1. Open a new Google Colab notebook and set Runtime → Change runtime type → T4 GPU (if available).
2. Upload/unzip dataset into `/content/ring_dataset`.
3. Clone the repository's feature branch or upload the training script and requirements file.
4. Install dependencies, then run the script:
   ```bash
   pip install torch torchvision Pillow numpy scikit-learn
   python tools/scale_model/train_scale_regression.py --csv /content/ring_dataset/manifest.csv --image-root /content/ring_dataset --epochs 25 --output /content/scale_model_best.pt
   ```
5. Download checkpoint:
   ```python
   from google.colab import files
   files.download('/content/scale_model_best.pt')
   ```

## Safety / measurement caveat
This image-only regression is an experimental learned estimate, not a physical scale instrument. It can fail with different camera distances, perspectives, ring designs, or lighting. Require independent held-out ring tests and compare MAE/RMSE/bias before app integration. It currently exports a PyTorch checkpoint, not a ready-to-run Android TFLite model.
