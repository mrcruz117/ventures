# Intake spec schema (v1)

Output of an intake. Plain JSON. Readable by the client, buildable by us.

```json
{
  "business": { "name": "", "type": "", "locations": [""], "size": "", "summary": "one paragraph" },
  "people": [ { "role": "", "count": 0, "does": "", "can_see": [""], "cannot_see": [""], "can_approve": [""] } ],
  "things": [ { "name": "", "plural": "", "description": "", "fields": [""], "today_lives_in": "spreadsheet / paper / app name" } ],
  "workflows": [ { "name": "", "for": "thing name", "steps": [""], "exceptions": [""] } ],
  "rules": [ { "id": "R1", "rule": "plain sentence", "numbers": [""], "said_by": "", "quote": "", "confidence": "high|medium|low" } ],
  "documents": [ { "name": "", "when": "", "to": "", "contains": [""] } ],
  "dashboards": [ { "for": "role", "wants": [""] } ],
  "integrations": [ { "system": "", "direction": "in|out|both", "notes": "" } ],
  "pains": [ { "pain": "", "cost": "" } ],
  "open_questions": [ "" ]
}
```

## Build tickets

```json
[ { "id": "T1", "epic": "", "title": "", "why": "", "acceptance": ["Given … when … then …"], "rules": ["R1"], "size": "S|M|L" } ]
```
