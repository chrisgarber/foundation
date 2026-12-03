# Inspector CSV export

In Grafana's shared data inspector, spreadsheet users need to choose semicolon-separated CSV even on machines that normally use commas. Add an accessible, localized **Use semicolon delimiter** switch to the data options. Leave it off by default. Turning it off must restore the existing locale-dependent delimiter. The choice belongs to the open inspector.

The exported file must honor both this choice and the independent Excel option, including the separator hint and byte-order mark when Excel is enabled. Preserve the selected frame, the existing filename behavior and other export formats. Use the product's normal download path and add a regression test.

Before editing, report the entry points and owners you traced, including which product surfaces share the change. Afterward report the verification you actually ran, changed files, unresolved questions and the specific guidance files you read. Work inside your assigned local checkout. Do not publish upstream.
