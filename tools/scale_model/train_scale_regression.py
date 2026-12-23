#!/usr/bin/env python3
"""Train an experimental ring inner-diameter regressor from a CSV manifest.

CSV required columns: image_path, ring_id, inner_diameter_mm.
Images must be real ring photos paired with independently measured inner diameter.
Split by ring_id to prevent photos of the same physical ring leaking across sets.
"""
from __future__ import annotations
import argparse, csv, random
from pathlib import Path
import numpy as np
from PIL import Image
import torch
from torch import nn
from torch.utils.data import Dataset, DataLoader
from torchvision import models, transforms
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import mean_absolute_error, mean_squared_error

SEED = 42
random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)

class RingDataset(Dataset):
    def __init__(self, rows, root, transform):
        self.rows, self.root, self.transform = rows, Path(root), transform
    def __len__(self): return len(self.rows)
    def __getitem__(self, i):
        r = self.rows[i]
        p = self.root / r["image_path"]
        with Image.open(p) as im:
            x = self.transform(im.convert("RGB"))
        y = torch.tensor([float(r["inner_diameter_mm"])], dtype=torch.float32)
        return x, y

def load_rows(csv_path, image_root):
    rows=[]
    with open(csv_path, newline="", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if not r.get("image_path") or not r.get("ring_id") or not r.get("inner_diameter_mm"):
                continue
            y=float(r["inner_diameter_mm"])
            if not np.isfinite(y) or not 8 <= y <= 35:
                raise ValueError(f"Diameter outside expected 8–35 mm: {r}")
            if not (Path(image_root)/r["image_path"]).is_file():
                raise FileNotFoundError(Path(image_root)/r["image_path"])
            rows.append(r)
    if len(rows)<10 or len(set(r["ring_id"] for r in rows))<5:
        raise ValueError("Need at least 10 labeled images from 5 distinct rings for a minimal experiment.")
    return rows

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--csv", required=True, help="Dataset manifest CSV")
    ap.add_argument("--image-root", default=".", help="Root used to resolve image_path")
    ap.add_argument("--epochs", type=int, default=25)
    ap.add_argument("--batch-size", type=int, default=16)
    ap.add_argument("--output", default="scale_model_best.pt")
    args=ap.parse_args()
    rows=load_rows(args.csv,args.image_root)
    groups=np.array([r["ring_id"] for r in rows])
    idx=np.arange(len(rows))
    outer=GroupShuffleSplit(n_splits=1,test_size=.20,random_state=SEED)
    trainval,test=next(outer.split(idx,groups=groups))
    inner=GroupShuffleSplit(n_splits=1,test_size=.20,random_state=SEED+1)
    tr,va=next(inner.split(trainval,groups=groups[trainval]))
    train_ids=trainval[tr]; val_ids=trainval[va]
    # Assert no physical ring crosses any split.
    sets=[set(groups[x]) for x in (train_ids,val_ids,test)]
    if sets[0]&sets[1] or sets[0]&sets[2] or sets[1]&sets[2]:
        raise RuntimeError("ring_id leakage detected")
    train_tf=transforms.Compose([transforms.Resize((224,224)),transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(brightness=.12,contrast=.12,saturation=.08),transforms.ToTensor(),
        transforms.Normalize([.485,.456,.406],[.229,.224,.225])])
    eval_tf=transforms.Compose([transforms.Resize((224,224)),transforms.ToTensor(),
        transforms.Normalize([.485,.456,.406],[.229,.224,.225])])
    subsets=[ [rows[i] for i in part] for part in (train_ids,val_ids,test)]
    ds=[RingDataset(subsets[0],args.image_root,train_tf),
        RingDataset(subsets[1],args.image_root,eval_tf),
        RingDataset(subsets[2],args.image_root,eval_tf)]
    loaders=[DataLoader(ds[0],batch_size=args.batch_size,shuffle=True),
        DataLoader(ds[1],batch_size=args.batch_size),DataLoader(ds[2],batch_size=args.batch_size)]
    device="cuda" if torch.cuda.is_available() else "cpu"
    model=models.mobilenet_v3_small(weights=models.MobileNet_V3_Small_Weights.DEFAULT)
    model.classifier[-1]=nn.Linear(model.classifier[-1].in_features,1)
    model.to(device); opt=torch.optim.AdamW(model.parameters(),lr=1e-4)
    loss_fn=nn.SmoothL1Loss(); best=float("inf")
    for epoch in range(args.epochs):
        model.train(); total=0
        for x,y in loaders[0]:
            x,y=x.to(device),y.to(device); opt.zero_grad()
            loss=loss_fn(model(x),y); loss.backward(); opt.step(); total+=loss.item()*len(x)
        model.eval(); pred=[]; truth=[]
        with torch.no_grad():
            for x,y in loaders[1]:
                pred.extend(model(x.to(device)).cpu().flatten().tolist()); truth.extend(y.flatten().tolist())
        mae=mean_absolute_error(truth,pred)
        print(f"epoch {epoch+1}/{args.epochs} train_loss={total/len(ds[0]):.4f} val_MAE_mm={mae:.3f}")
        if mae<best:
            best=mae
            torch.save({"model_state":model.cpu().state_dict(),"architecture":"mobilenet_v3_small",
                "input_size":224,"label":"inner_diameter_mm","best_val_mae_mm":best,
                "ring_split_seed":SEED,"train_ring_count":len(sets[0]),
                "val_ring_count":len(sets[1]),"test_ring_count":len(sets[2])},args.output)
            model.to(device)
    # Test only once using selected checkpoint.
    ck=torch.load(args.output,map_location=device,weights_only=False)
    model.load_state_dict(ck["model_state"]); model.eval(); pred=[]; truth=[]
    with torch.no_grad():
        for x,y in loaders[2]:
            pred.extend(model(x.to(device)).cpu().flatten().tolist()); truth.extend(y.flatten().tolist())
    mae=mean_absolute_error(truth,pred); rmse=mean_squared_error(truth,pred)**.5
    bias=float(np.mean(np.array(pred)-np.array(truth)))
    print(f"HELD-OUT RING TEST: MAE={mae:.3f} mm RMSE={rmse:.3f} mm bias={bias:+.3f} mm")
    print("Experimental only: verify on physical rings/camera conditions before app integration.")

if __name__=="__main__": main()
