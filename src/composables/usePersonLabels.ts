import { useI18n } from "vue-i18n";
import type { PersonInfo } from "@/domain/people";

/** Auswahl „Neuer Spieler“ statt einer Kennung. */
export const NEW_PERSON = "new";

export function usePersonLabels() {
  const { t } = useI18n({ useScope: "global" });

  const personName = ({ name }: Pick<PersonInfo, "name">) =>
    name || t("people.unnamed");

  /** Die Partner unterscheiden gleichnamige Personen. */
  const personCaption = ({ partners }: Pick<PersonInfo, "partners">) =>
    partners.length
      ? t("people.with", {
          partners: partners.map(name => personName({ name })).join(", ")
        })
      : t("people.noTeam");

  return { personName, personCaption };
}
