import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { HackerFx } from "@/components/license/hacker-fx"

export function LicenseFormatCard() {
  return (
    <Card className="bg-muted/50">
      <HackerFx />
      <CardHeader>
        <CardTitle className="text-lg">Formato de licencia UPLINK</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="space-y-2">
          <p className="text-muted-foreground">La clave de licencia sigue el formato:</p>
          <code className="block overflow-x-auto rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground">
            {"{hash_bcrypt}@{license_id}@{fecha_activacion}@{dias_validez}@{nombre_propietario}"}
          </code>
        </div>

        <p className="text-muted-foreground">
          El hash bcrypt se calcula sobre{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">
            {"{fecha}-{dias}-{nombre}"}
          </code>{" "}
          y se guarda con prefijo <code className="rounded bg-background px-1 font-mono text-foreground">$2y$</code>,
          el formato nativo de <code className="rounded bg-background px-1 font-mono text-foreground">password_hash</code>{" "}
          de PHP que verifican UPLINK y BITSELL. El ID de licencia viaja en la clave pero no entra en la firma.
        </p>

        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">Generar licencia VIP</span> usa exactamente la misma firma y
          formato de 5 partes, con tramos de validez de 30 días, 1 a 5 años y tiempo infinito. El tiempo infinito se
          firma con <code className="rounded bg-background px-1 font-mono text-foreground">360.000</code> días
          (qty = 360.000, igual que la fila real de lic_info), de modo que UPLINK nunca la considera vencida y el
          validador la reconoce como licencia VIP sin vencimiento. La pestaña VIP pide además la fecha de activación y
          el propietario de la licencia instalada (init y owner de lic_info) para firmar el código directo que
          BITSELL acepta sin error.
        </p>

        <p className="text-muted-foreground">
          Al aplicar el SQL de cualquier licencia generada se sustituye la licencia existente en las dos tablas de
          bd_pos: la fila id 1 de <code className="rounded bg-background px-1 font-mono text-foreground">lic_info</code>{" "}
          (init, qty, owner, string, license_id) y la fila id 1 de{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">lic_code</code> (code, con la misma
          firma bcrypt de la licencia).
        </p>

        <p className="text-muted-foreground">
          La firma es la misma que usaba BITSELL: bcrypt sobre{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">
            {"{fecha}-{días}-{propietario}"}
          </code>
          . Al validar se aceptan hashes{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">$2y$</code>,{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">$2b$</code> y{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">$2a$</code>, con un costo entre 10 y
          14.
        </p>

        <p className="text-muted-foreground">
          La pantalla <span className="font-medium text-foreground">Actualizar licencia</span> de BITSELL espera el
          código manual{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">{"{hash}@{días}"}</code> y lo comprueba
          con{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">
            {"password_verify(init + '-' + días + '-' + owner, hash)"}
          </code>{" "}
          usando el <code className="rounded bg-background px-1 font-mono text-foreground">init</code> y el{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">owner</code> que ya están en{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">lic_info</code>. Después BITSELL solo
          guarda <code className="rounded bg-background px-1 font-mono text-foreground">qty</code> y{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">string</code>: el init, el propietario
          y el ID instalados no cambian, y los días son el total desde ese init, no los restantes. Por eso la clave
          UPLINK de 5 partes no sirve en esa pantalla y un código firmado con una fecha o un propietario nuevos es
          rechazado con «La clave de licencia no es válida para este negocio».
        </p>

        <p className="text-muted-foreground">
          Los días que se introducen en <span className="font-medium text-foreground">Generar licencia VIP</span> son
          siempre los días de validez reales de la licencia, contados desde su fecha de activación; la fecha de
          vencimiento se calcula con ellos y, si se edita, los días se ajustan para que ambos coincidan. La clave de 5
          partes y el SQL llevan exactamente esos días (qty). En el código directo, como BITSELL conserva el init
          instalado y solo guarda qty, el hash firma los días de validez más los días ya transcurridos desde ese init
          instalado: el vencimiento sigue siendo el mismo y BITSELL muestra los mismos días restantes. Los tramos de 1
          a 5 años se cuentan como años calendario (pueden ser 365 o 366 días según caiga el año bisiesto). Los días
          restantes se calculan con la fecha local del equipo que genera para que coincidan con los de BITSELL aunque
          el servidor esté en otro huso horario.
        </p>

        <p className="text-muted-foreground">
          Hay dos caminos y{" "}
          <span className="font-medium text-foreground">no se deben mezclar</span>: el{" "}
          <span className="font-medium text-foreground">código directo</span> sirve solo si NO se ejecuta el SQL y
          conserva el init, el owner y el ID instalados; el{" "}
          <span className="font-medium text-foreground">código posterior al SQL</span> solo sirve después de ejecutar
          el SQL, que cambia init, owner e ID. Si se ejecuta el SQL y luego se pega el código directo, BITSELL responde
          «La clave de licencia no es válida para este negocio. No se modificó la licencia actual.» porque el init ya
          es otro. Cuando la licencia instalada está vencida (o vence hoy, que BITSELL ya cuenta como vencida) la
          sesión se cierra y la pantalla de licencia del login usa un token temporal: si aparece «La sesión ha expirado.
          Recarga la página e inténtalo de nuevo.», recargue la página de BITSELL antes de pegar el código o, mejor,
          aplique el SQL y vuelva a iniciar sesión.
        </p>

        <p className="text-muted-foreground">
          En <span className="font-medium text-foreground">Validar existente</span> puede pegar el hash, una clave
          UPLINK completa, un código{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">hash@días</code> o el SQL{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">INSERT</code>/
          <code className="rounded bg-background px-1 font-mono text-foreground">UPDATE</code> de{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">lic_info</code> para rellenar los
          campos. Desde ese mismo formulario puede reemitir una licencia válida con esos datos (o solo con el ID y el
          propietario) para sustituir la existente aunque su hash anterior esté dañado o vencido.
        </p>

        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>El nombre del propietario no puede contener el carácter @.</li>
          <li>El ID de licencia solo admite letras, números, guion y guion bajo.</li>
          <li>La fecha de activación debe existir realmente y usar el formato YYYY-MM-DD.</li>
          <li>Las claves pegadas con saltos de línea o espacios alrededor de @ se limpian antes de validar.</li>
        </ul>
      </CardContent>
    </Card>
  )
}
