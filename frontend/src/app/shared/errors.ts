import { HttpErrorResponse } from '@angular/common/http';

export function describeError(error: HttpErrorResponse, fallback: string): string {
  if (error.status === 0) {
    return 'Impossible de joindre la plateforme. Vérifiez votre connexion puis réessayez.';
  }

  if (error.status === 400) {
    return 'Certaines informations sont invalides. Vérifiez les champs saisis puis réessayez.';
  }

  if (error.status === 401) {
    return 'Votre connexion a expiré. Veuillez vous reconnecter.';
  }

  if (error.status === 403) {
    return 'Vous n’avez pas les droits nécessaires pour effectuer cette action.';
  }

  if (error.status === 404) {
    return 'L’élément demandé est introuvable.';
  }

  if (error.status === 409) {
    return 'Cette opération est déjà en cours ou entre en conflit avec une autre.';
  }

  if (error.status === 429) {
    return 'Trop de demandes en peu de temps. Patientez un instant puis réessayez.';
  }

  if (error.status === 503) {
    return 'La plateforme est momentanément indisponible. Réessayez dans quelques instants.';
  }

  return fallback;
}
