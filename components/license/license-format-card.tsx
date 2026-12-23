import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function LicenseFormatCard() {
  return (
    <Card className="bg-muted/50">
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
          y se guarda con prefijo <code className="rounded bg-background px-1 font-mono text-foreground">$2b$</code>, igual que en la tabla lic_info. El ID de licencia viaja en la clave pero no entra en la firma.
        </p>

        <p className="text-muted-foreground">
          Para validar una licencia existente o marcada como inválida use la pestaña{" "}
          <span className="font-medium text-foreground">Validar existente</span>: se reconstruye la clave con el hash
          y los datos de la fila <code className="rounded bg-background px-1 font-mono text-foreground">lic_info</code>{" "}
          (ID, propietario, fecha de activación y días de validez).
        </p>

        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>El nombre del propietario no puede contener el carácter @.</li>
          <li>El ID de licencia solo admite letras, números, guion y guion bajo.</li>
          <li>La fecha de activación debe existir realmente y usar el formato YYYY-MM-DD.</li>
        </ul>
      </CardContent>
    </Card>
  )
}
