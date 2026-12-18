import type { Face } from '../../types';
export type ExpressionName='neutral'|'happy'|'sad'|'angry'|'surprised'|'scared'|'confused'|'thinking'|'laughing'|'worried';
const EXPRESSIONS:Record<ExpressionName,Face>={
 neutral:{eyes:1,brow:0,mouth:0,open:0}, happy:{eyes:1.08,brow:.12,mouth:.72,open:.08}, sad:{eyes:.88,brow:.55,mouth:-.62,open:0}, angry:{eyes:.92,brow:-.85,mouth:-.48,open:.04}, surprised:{eyes:1.4,brow:.85,mouth:0,open:.82}, scared:{eyes:1.35,brow:.9,mouth:-.45,open:.58,sweat:true}, confused:{eyes:1.05,brow:.42,lidTilt:.35,mouth:-.12,open:.08}, thinking:{eyes:.9,brow:.18,mouth:-.08,look:[-.35,.12]}, laughing:{eyes:.72,brow:.2,mouth:.9,open:.72}, worried:{eyes:1.12,brow:.78,mouth:-.42,open:.06}
};
/** Returns a fresh face object so callers can safely animate/mutate their own copy. */
export function getExpression(name:ExpressionName):Face{return {...EXPRESSIONS[name],look:EXPRESSIONS[name].look?[...EXPRESSIONS[name].look] as [number,number]:undefined};}
export function listExpressions():ExpressionName[]{return Object.keys(EXPRESSIONS) as ExpressionName[];}
