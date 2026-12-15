# အလုပ်ရုံ Backup / Restore

## ပါဝင်သောဒေတာ
- သတ္တုစပ်စမ်းသပ်မှတ်တမ်းများ (`goldsmith-alloy-trials-v1`)
- ရွှေ၊ ကြေးနီ၊ ငွေ ကုန်ကြမ်းအဝင်/အထွက်စာရင်း (`goldsmith-workshop-inventory-v1`)

## Backup
အလုပ်ရုံ > Backup / Restore မှ JSON ဖိုင်ထုတ်ယူနိုင်သည်။ Version 1 envelope တွင် app identifier၊ version၊ export timestamp နှင့် dataset နှစ်ခုပါဝင်သည်။ ဖိုင်ကို app/browser အပြင်ဘက် လုံခြုံသောနေရာတွင် သိမ်းထားပါ။

## Restore
1. Backup JSON ဖိုင်ရွေးပါ။
2. App က JSON syntax၊ app identifier၊ supported version၊ record fields၊ numeric ranges၊ date strings နှင့် record IDs တို့ကို စစ်ဆေးသည်။
3. စစ်ဆေးပြီးသော dataset အရေအတွက်ကို ပြသသည်။
4. အတည်ပြုမှသာ dataset နှစ်ခုလုံးကို restore လုပ်သည်။
5. Restore သည် လက်ရှိ dataset နှစ်ခုကို Backup ထဲက dataset ဖြင့် အစားထိုးသည်။ Merge မလုပ်ပါ။
6. Storage write တစ်ခု မအောင်မြင်ပါက မူလတန်ဖိုးများကို ပြန်ထားရန် best-effort rollback လုပ်သည်။

## ကန့်သတ်ချက်များ
- LocalStorage သာအသုံးပြုသည်။ Cloud Sync၊ account sync၊ encryption-at-rest နှင့် multi-device merge မပါဝင်။
- Backup ဖိုင်ကိုယ်တိုင် encrypt မလုပ်ထားပါ။ အလုပ်ရုံအချက်အလက်များပါဝင်နိုင်သောကြောင့် လုံခြုံစွာ သိမ်းဆည်း/မျှဝေပါ။
- Restore မလုပ်မီ လက်ရှိဒေတာကို Backup ထုတ်ထားရန် အကြံပြုသည်။
- 10 MB ထက်ကြီးသော import ဖိုင်ကို UI က လက်မခံပါ။
- Version မကိုက်ညီသောဖိုင်များကို လက်မခံပါ။ နောက်ပိုင်း schema ပြောင်းလဲပါက migration လိုအပ်နိုင်သည်။
