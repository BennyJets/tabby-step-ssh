# tabby-step-ssh

A [Tabby](https://tabby.sh) plugin for people who get short-lived SSH certificates from
[step-ca](https://smallstep.com/docs/step-ca/). When there's no valid certificate in your SSH agent, it shows a
blocking prompt and runs `step ssh login` for you, so you can sign in with your SSO provider (Authelia, Keycloak,
Google, ...) in the browser.

It checks when Tabby starts, every 30 seconds after that, and whenever the window gains focus. The prompt closes once a
valid certificate is in the agent, including when you log in from the command line. **Skip for now** hides it for a
while, so that a CA outage can't lock you out of your terminal.

## Requirements

- The [`step` CLI](https://smallstep.com/docs/step-cli/installation/), set up for your CA with `step ca bootstrap`
- A running SSH agent, and `ssh-add` in your `PATH`
- `step ssh login <you> --provisioner <name>` works in a terminal without asking any questions there. Browser-based
  (OIDC) provisioners do. For ones that need a password, add `--provisioner-password-file` to the additional arguments.

## Install

You need Git and [Node.js](https://nodejs.org). Clone the repo somewhere permanent, since Tabby will load it from there:

    git clone https://github.com/BennyJets/tabby-step-ssh.git
    cd tabby-step-ssh
    npm install
    npm run build

Then link it into Tabby's plugin folder.

macOS:

    mkdir -p ~/Library/Application\ Support/tabby/plugins/node_modules
    ln -s "$PWD" ~/Library/Application\ Support/tabby/plugins/node_modules/

Linux:

    mkdir -p ~/.config/tabby/plugins/node_modules
    ln -s "$PWD" ~/.config/tabby/plugins/node_modules/

Windows (Command Prompt):

    mkdir "%APPDATA%\tabby\plugins\node_modules"
    mklink /J "%APPDATA%\tabby\plugins\node_modules\tabby-step-ssh" "%CD%"

Restart Tabby. To update, run `git pull && npm install && npm run build` and restart Tabby again.

Only macOS has been tested so far.

## Set up

Open **Settings > Step SSH** and fill in your identity and provisioner. Nothing is checked until the identity is set.

**Test sign-in** at the bottom of the page does a real login with these settings, even if you already have a valid
certificate, and checks that a new one reaches your agent.

| Setting | `config.yaml` key | |
| --- | --- | --- |
| Identity | `identity` | The name you pass to `step ssh login`. A certificate counts if this is its key ID, one of its principals, or its comment in the agent |
| Provisioner | `provisioner` | Can be blank if your CA only has one that can issue SSH certificates |
| Additional arguments | `extraArgs` | For example `--context homelab` or `--not-after 8h` |
| Path to step | `stepPath` | Only needed if it isn't found automatically |
| Skip duration | `skipMinutes` | Defaults to 60 |

The keys go under `stepSSH:` if you'd rather edit the file.

In your SSH profiles, set the authentication method to Automatic or Agent.

## Troubleshooting

- **The prompt comes back after signing in:** compare your identity with the key ID and principals shown by
  `ssh-add -L | ssh-keygen -L -f -`.
- **Restored SSH tabs fail at startup:** they can try to connect before you've signed in. Reconnect them afterwards.

## Development

`npm test` builds the plugin and runs the unit tests.

## License

MIT
