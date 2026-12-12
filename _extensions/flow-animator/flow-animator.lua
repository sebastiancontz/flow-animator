local function trazo_vivo(args, kwargs)
  if not quarto.doc.is_format("html:js") then
    return pandoc.Para({ pandoc.Str("Flow Animator: abre la versión HTML para ver la animación.") })
  end

  local source = args[1] and pandoc.utils.stringify(args[1]) or ""
  if source == "" then
    error("Flow Animator requiere un archivo JSON, por ejemplo {{< flow-animator escenas.json >}}.")
  end
  local base = pandoc.path.directory(quarto.doc.input_file)
  local path = pandoc.path.is_absolute(source) and source or pandoc.path.join({base, source})
  local file, reason = io.open(path, "rb")
  if not file then
    error("Flow Animator no pudo abrir " .. path .. ": " .. reason)
  end
  local json = file:read("*a")
  file:close()
  json = json:gsub("^\239\187\191", ""):gsub("<", "\\u003c")

  local heading = kwargs.heading and tonumber(pandoc.utils.stringify(kwargs.heading)) or 3
  if heading < 1 or heading > 6 or heading % 1 ~= 0 then
    error("Flow Animator: heading debe ser un entero entre 1 y 6.")
  end
  local flags = ""
  for _, name in ipairs({"compact", "caption"}) do
    local value = kwargs[name] and pandoc.utils.stringify(kwargs[name]) or ""
    if value ~= "" and value ~= "true" and value ~= "false" then
      error("Flow Animator: " .. name .. " debe ser true o false.")
    end
    if value ~= "" then flags = flags .. string.format(' data-%s="%s"', name, value) end
  end

  quarto.doc.add_html_dependency({
    name = "flow-animator",
    version = "0.2.0",
    scripts = {"flow-animator.js"},
    stylesheets = {"flow-animator.css"},
    resources = {"THIRD-PARTY.txt"},
    head = "<!-- Flow Animator incluye iconos Lucide con licencia ISC y React con licencia MIT. Avisos completos en THIRD-PARTY.txt de la extensión. -->"
  })

  local markup = string.format(
    '<div data-flow-animator data-heading="%d"%s><script type="application/json">%s</script></div>',
    heading, flags, json
  )
  return pandoc.RawBlock("html", markup)
end

return { ["flow-animator"] = trazo_vivo }
