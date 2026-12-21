"""Provision the three Woodgrove lifecycle agents in Microsoft Foundry.

Not executed against a live project in this repo. Shapes follow azure-ai-projects 2.x (2.12 at the
time of writing); verify class names against the SDK version you install.

    pip install "azure-ai-projects>=2.0" azure-identity
    python agents/foundry/provision.py                 # dry run: prints what would be created
    python agents/foundry/provision.py --apply         # creates a new version of each agent
    python agents/foundry/provision.py --apply --smoke # then sends one synthetic idea to the Brief Shaper

Environment (placeholders only, never commit values):
    FOUNDRY_PROJECT_ENDPOINT       https://<resource>.services.ai.azure.com/api/projects/<project>
    FOUNDRY_MODEL_DEPLOYMENT       model deployment name in the project
    SEARCH_CONNECTION_ID           project connection id for the Azure AI Search resource
    WORKIQ_CONNECTION_ID           optional; Work IQ tool connection (preview at the time of writing)
    ATLASSIAN_MCP_URL              optional; remote MCP server url for read-only Jira and Confluence lookups
    ATLASSIAN_MCP_CONNECTION_ID    optional; project connection holding the MCP credential
    ATLASSIAN_MCP_READ_TOOLS       optional; comma-separated read-only tool names (verify in your tenant)

Authentication is Microsoft Entra ID through DefaultAzureCredential. No keys are read or written.
"""

from __future__ import annotations

import argparse
import copy
import json
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCHEMAS = HERE / "schemas"

# Strict structured output does not accept these keywords. The Node core enforces them instead.
STRICT_UNSUPPORTED = ("maxLength", "minLength", "maxItems", "minItems", "pattern")


def to_strict(schema: dict) -> dict:
    """Return a copy of the schema without keywords strict mode rejects."""
    s = copy.deepcopy(schema)

    def walk(node):
        if isinstance(node, dict):
            for k in STRICT_UNSUPPORTED:
                node.pop(k, None)
            node.pop("title", None)
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(s)
    return s


def env(name: str, required: bool = True) -> str | None:
    value = os.environ.get(name)
    if required and not value:
        sys.exit(f"Missing environment variable {name}")
    return value


def instructions_for(agent: dict) -> str:
    return "\n\n".join((HERE / f).read_text(encoding="utf-8") for f in agent["instructions"])


def build_tools(agent: dict, models) -> list:
    tools = []
    for t in agent.get("tools", []):
        conn = env(t["connection_env"], required=not t.get("optional"))
        if t["type"] == "azure_ai_search":
            tools.append(
                models.AzureAISearchTool(
                    azure_ai_search=models.AzureAISearchToolResource(
                        indexes=[
                            models.AISearchIndexResource(
                                project_connection_id=conn,
                                index_name=t["index"],
                                query_type=t["query_type"],
                                top_k=t["top_k"],
                            )
                        ]
                    )
                )
            )
        elif t["type"] == "work_iq" and conn:
            # Preview at the time of writing. Requires AIProjectClient(allow_preview=True).
            tools.append(models.WorkIQPreviewTool(project_connection_id=conn))
        elif t["type"] == "mcp":
            url = env(t["url_env"], required=False)
            allowed = [x.strip() for x in (env(t["allowed_tools_env"], required=False) or "").split(",") if x.strip()]
            if url and conn and allowed:
                # Read-only tools only. Needs verification: tool names depend on the MCP server you use.
                tools.append(
                    models.MCPTool(
                        server_label=t["server_label"],
                        server_url=url,
                        allowed_tools=allowed,
                        require_approval=t.get("require_approval", "always"),
                        project_connection_id=conn,
                    )
                )
    return tools


def build_definition(agent: dict, models, model_deployment: str):
    schema = to_strict(json.loads((SCHEMAS / f"{agent['schema']}.json").read_text(encoding="utf-8")))
    return models.PromptAgentDefinition(
        model=model_deployment,
        instructions=instructions_for(agent),
        tools=build_tools(agent, models),
        text=models.PromptAgentDefinitionTextOptions(
            format=models.TextResponseFormatJsonSchema(name=agent["schema"], schema=schema, strict=True)
        ),
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="create agent versions (default is a dry run)")
    parser.add_argument("--smoke", action="store_true", help="after --apply, send one synthetic idea to the Brief Shaper")
    args = parser.parse_args()

    catalogue = json.loads((HERE / "agents.json").read_text(encoding="utf-8"))

    if not args.apply:
        for a in catalogue["agents"]:
            schema = to_strict(json.loads((SCHEMAS / f"{a['schema']}.json").read_text(encoding="utf-8")))
            print(f"would create {a['name']}: schema {a['schema']} ({len(json.dumps(schema))} bytes strict), "
                  f"tools {[t['type'] for t in a.get('tools', [])]}, instructions {len(instructions_for(a))} chars")
        print("Dry run. Set the environment variables and pass --apply to create versions.")
        return

    from azure.identity import DefaultAzureCredential
    from azure.ai.projects import AIProjectClient
    from azure.ai.projects import models

    project = AIProjectClient(
        endpoint=env("FOUNDRY_PROJECT_ENDPOINT"),
        credential=DefaultAzureCredential(),
        allow_preview=bool(env("WORKIQ_CONNECTION_ID", required=False)),
    )
    model_deployment = env(catalogue["model_env"])
    created = {}
    for a in catalogue["agents"]:
        version = project.agents.create_version(agent_name=a["name"], definition=build_definition(a, models, model_deployment))
        created[a["key"]] = version
        print(f"created {a['name']} version {version.version}")

    if args.smoke:
        brief = created["brief-shaper"]
        openai = project.get_openai_client()
        response = openai.responses.create(
            input="Idea: rewrite the fee section of the annual retirement statement in plain language. Fees do not change.",
            extra_body={"agent_reference": {"type": "agent_reference", "name": brief.name, "version": brief.version}},
        )
        # Validate with the Node core before trusting it: node -e "..." or pipe into the workbench API.
        print(response.output_text)


if __name__ == "__main__":
    main()
