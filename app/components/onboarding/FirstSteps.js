import { ACTIVE_STATUSES, onboardingSteps } from '@/lib/services/onboardingService';
import { normalizeTapiLook } from '@/app/lib/tapi';
import FirstStepsClient from './FirstStepsClient';

// Primeros pasos arriba de "Productos". Solo para tiendas que se registraron solas (o que pidieron
// verlos de nuevo desde Perfil). Las tiendas del admin y las anteriores no ven nada.
export default async function FirstSteps({ vendor }) {
  if (!ACTIVE_STATUSES.includes(vendor.onboardingStatus)) return null;
  const { steps } = await onboardingSteps(vendor);
  return (
    <FirstStepsClient
      status={vendor.onboardingStatus}
      storeName={vendor.name}
      look={normalizeTapiLook(vendor.assistantLook)}
      assistantAvailable={Boolean(process.env.OLLAMA_URL)}
      steps={steps}
    />
  );
}
