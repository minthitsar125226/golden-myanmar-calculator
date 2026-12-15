import { describe, expect, it } from 'vitest';
import { exportAlloyTrialsCsv, filterAlloyTrials } from './alloyTrialTools';
import { createAlloyTrial, type AlloyTrial } from './alloyTrialDatabase';
const base = { name:'ရွှေစပ်နည်း A',status:'tested' as const,goldWeight:{kyat:1,pae:0,yway:0,point:0},goldPurityPae:16,copperGrams:0.5,silverGrams:0.5,gramStandard:'old' as const,theoreticalPurityPae:15.1,measuredPurityPae:15.05,observedColor:'အဝါ',workCondition:'annealed' as const,workability:'ကောင်း',processNotes:'',generalNotes:'' };
const a=createAlloyTrial(base,new Date('2026-01-01T00:00:00Z'));
const b=createAlloyTrial({...base,name:'စမ်းသပ်မပြီးသေး',status:'draft',observedColor:'အနီ',measuredPurityPae:null},new Date('2026-01-02T00:00:00Z'));
describe('alloy trial tools',()=>{
 it('filters by status and Burmese text query',()=>{expect(filterAlloyTrials([a,b],'အဝါ','all')).toHaveLength(1);expect(filterAlloyTrials([a,b],'','draft')).toHaveLength(1);});
 it('exports UTF-8 BOM and assay columns',()=>{const csv=exportAlloyTrialsCsv([a]);expect(csv.charCodeAt(0)).toBe(0xFEFF);expect(csv).toContain('Assay ပဲရည်');expect(csv).toContain('15.05');});
 it('escapes CSV quotes and neutralizes formula-leading text',()=>{const csv=exportAlloyTrialsCsv([{...a,name:'=1+1 "x"'}]);expect(csv).toContain('""x""');expect(csv).toContain("'=1+1");});
});
