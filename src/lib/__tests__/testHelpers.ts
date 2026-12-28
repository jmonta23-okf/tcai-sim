import { simulatorConfig } from '../../config/simulatorConfig';

/** Primer id de referència oficial del simulador (per als tests). */
export function SAMPLE_REFERENCE_ID_FALLBACK(): string {
  return simulatorConfig.sampleReferences[0].id;
}
