import { orpc } from "@/lib/api";

/**
 * « Mein Klausurplan » — le programme guidé jusqu'aux examens.
 *
 * Le calendrier n'est pas stocké : le serveur le recalcule à chaque lecture
 * (api/lib/klausur-plan.ts). Toute écriture invalide donc la lecture entière,
 * et non une ligne : une matière ajoutée déplace des blocs de toute la période.
 */
export const programmeMineOptions = () => orpc.programme.mine.queryOptions();
export const programmeMineKey = () => orpc.programme.mine.key();

export const programmeSetupOptions = () => orpc.programme.setup.mutationOptions();
export const programmeSaveFachOptions = () => orpc.programme.saveFach.mutationOptions();
export const programmeRemoveFachOptions = () => orpc.programme.removeFach.mutationOptions();
export const programmeRemoveOptions = () => orpc.programme.remove.mutationOptions();
export const programmeToggleOptions = () => orpc.programme.toggle.mutationOptions();
export const programmeSuggestOptions = () => orpc.programme.suggest.queryOptions();
export const programmeSuggestKey = () => orpc.programme.suggest.key();
export const programmeAdoptOptions = () => orpc.programme.adopt.mutationOptions();
