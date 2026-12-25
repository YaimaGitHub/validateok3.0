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
          Cada licencia generada incluye dos códigos BITSELL: el{" "}
          <span className="font-medium text-foreground">código directo</span>, firmado con el init y el owner de la
          licencia instalada (indicados en el formulario o tomados de la clave actual al renovar) y con los días
          totales necesarios para que venza igual que la licencia nueva, que sobrescribe la licencia sin ejecutar SQL;
          y el <span className="font-medium text-foreground">código posterior al SQL</span>, firmado con los datos
          nuevos, que BITSELL acepta una vez aplicado el SQL. Aplicar el SQL permite además cambiar la fecha de
          activación, el propietario y el ID de la licencia instalada.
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
