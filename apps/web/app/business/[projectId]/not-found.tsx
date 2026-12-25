import { getWebMessages } from "../../../i18n/locale";
import NotFound from "../../not-found";
import { ShellHeader } from "../../ShellHeader";
import { BoardOnly } from "./BoardOnly";

/**
 * The 404 of one project's routes (ORV-379 design section 10): today's page, under the app header
 * where the shell draws none, which is the board's address.
 */
export default async function ProjectNotFound() {
  const { locale, m } = await getWebMessages();
  return (
    <>
      <BoardOnly>
        <ShellHeader locale={locale} m={m} />
      </BoardOnly>
      {await NotFound()}
    </>
  );
}
