import { describe, expect, it } from 'vitest';
import { compareAssay, createAlloyTrial, parseAlloyTrials, validateAlloyTrial } from './alloyTrialDatabase';
const base = { name:'နမူနာ A',status:'draft' as const,goldWeight:{kyat:1,pae:0,yway:0,point:0},goldPurityPae:16,copperGrams:0.5,silverGrams:0.5,gramStandard:'old' as const,theoreticalPurityPae:15.1,measuredPurityPae:null,observedColor:'',workCondition:'annealed' as const,workability:'',processNotes:'',generalNotes:'' };
describe('workshop alloy trial database',()=>{
 it('creates timestamped draft records',()=>{const item=createAlloyTrial(base,new Date('2026-01-01T00:00:00Z'));expect(item.createdAt).toBe('2026-01-01T00:00:00.000Z');expect(item.status).toBe('draft');});
 it('requires assay data before verified status',()=>{expect(()=>validateAlloyTrial({...base,status:'verified'})).toThrow(/assay/i);});
 it('allows measured tested results and computes signed difference',()=>{const item={...base,status:'tested' as const,measuredPurityPae:15.05};expect(compareAssay(item)).toBeCloseTo(-0.05);});
 it('rejects out-of-range assay',()=>{expect(()=>validateAlloyTrial({...base,measuredPurityPae:16.1})).toThrow();});
 it('rejects malformed mass, invalid standard and missing descriptive fields',()=>{
   expect(()=>validateAlloyTrial({...base,goldWeight:{kyat:Number.NaN,pae:0,yway:0,point:0}})).toThrow();
   expect(()=>validateAlloyTrial({...base,goldWeight:{kyat:0,pae:0,yway:0,point:0}})).toThrow();
   expect(()=>validateAlloyTrial({...base,gramStandard:'unknown' as 'old'})).toThrow();
   expect(()=>validateAlloyTrial({...base,observedColor:null as unknown as string})).toThrow();
 });
 it('drops invalid dates, malformed rows and duplicate IDs from persisted storage',()=>{
   const item=createAlloyTrial(base,new Date('2026-01-01T00:00:00Z'));
   expect(parseAlloyTrials(JSON.stringify([item,{...item,id:'bad-date',createdAt:'invalid'},{...item,name:'duplicate'}]))).toEqual([item]);
 });
 it('safely handles corrupt storage and round trips records',()=>{expect(parseAlloyTrials('{')).toEqual([]);const item=createAlloyTrial(base);expect(parseAlloyTrials(JSON.stringify([item]))).toHaveLength(1);});
});
