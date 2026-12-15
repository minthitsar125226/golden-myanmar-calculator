import type { AlloyTrial } from './alloyTrialDatabase';

export type AlloyTrialFilter = 'all' | 'draft' | 'tested' | 'verified';
export function filterAlloyTrials(trials: AlloyTrial[], query: string, status: AlloyTrialFilter): AlloyTrial[] {
  const needle = query.trim().toLocaleLowerCase();
  return trials.filter((trial) => {
    const matchesStatus = status === 'all' || trial.status === status;
    const haystack = [trial.name, trial.observedColor, trial.workability, trial.processNotes, trial.generalNotes].join(' ').toLocaleLowerCase();
    return matchesStatus && (!needle || haystack.includes(needle));
  });
}
function csvCell(value: string | number): string {
  let text = String(value);
  if (/^[=+@\-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
export function exportAlloyTrialsCsv(trials: AlloyTrial[]): string {
  const headers = ['စမ်းသပ်မှုအမည်','ရက်စွဲ','အဆင့်','ရွှေကျပ်သား','ရွှေပဲ','ရွှေပဲရည်','ကြေးနီဂရမ်','ငွေဂရမ်','ကျပ်သားဂရမ်စံ','သီအိုရီပဲရည်','Assay ပဲရည်','ကွာခြားချက်','အရောင်','သတ္တုအခြေအနေ','အလုပ်လုပ်ပုံ','လုပ်ငန်းစဉ်မှတ်ချက်','အခြားမှတ်ချက်'];
  const rows = trials.map((t) => [
    t.name, t.createdAt, t.status, t.goldWeight.kyat, t.goldWeight.pae, t.goldPurityPae,
    t.copperGrams, t.silverGrams, t.gramStandard === 'old' ? 16.606 : 16.329,
    t.theoreticalPurityPae, t.measuredPurityPae ?? '',
    t.measuredPurityPae === null ? '' : (t.measuredPurityPae - t.theoreticalPurityPae).toFixed(4),
    t.observedColor, t.workCondition, t.workability, t.processNotes, t.generalNotes
  ]);
  return '\uFEFF' + [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
}
