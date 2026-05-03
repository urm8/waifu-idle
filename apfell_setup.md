# Apfel Setup For Waifu Idle

Waifu Idle talks to Apfel through its local OpenAI-compatible server:

```sh
http://127.0.0.1:11434/v1/chat/completions
```

## Requirements

- Apple Silicon Mac
- macOS 26 Tahoe or newer
- Apple Intelligence enabled
- Homebrew

## Install Apfel

```sh
brew install apfel
apfel --model-info
```

If `apfel --model-info` reports that the model is unavailable, enable Apple Intelligence in macOS settings first.

## One-Time Manual Start

Use this for quick testing:

```sh
apfel --serve --host 127.0.0.1 --port 11434
```

In another terminal, verify it:

```sh
curl -sS http://127.0.0.1:11434/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model":"apple-foundationmodel","messages":[{"role":"user","content":"Say hello in one short sentence."}],"max_tokens":40}'
```

## Start Apfel Automatically With launchd

From the Waifu Idle repo:

```sh
chmod +x scripts/install_apfel_launch_agent.sh
scripts/install_apfel_launch_agent.sh
```

This installs:

```sh
~/Library/LaunchAgents/com.urm8.waifu-idle.apfel.plist
```

It starts Apfel as:

```sh
apfel --serve --host 127.0.0.1 --port 11434
```

## Check Status

```sh
launchctl print gui/$(id -u)/com.urm8.waifu-idle.apfel
curl -sS http://127.0.0.1:11434/v1/models
```

Logs:

```sh
tail -f ~/Library/Logs/waifu-idle-apfel.out.log
tail -f ~/Library/Logs/waifu-idle-apfel.err.log
```

## Stop Or Remove

Stop the service:

```sh
launchctl bootout gui/$(id -u)/com.urm8.waifu-idle.apfel
```

Remove it:

```sh
rm ~/Library/LaunchAgents/com.urm8.waifu-idle.apfel.plist
```

## Port Conflict

Waifu Idle expects Apfel on port `11434`. If another app uses that port, stop that app first, then restart Apfel:

```sh
launchctl kickstart -k gui/$(id -u)/com.urm8.waifu-idle.apfel
```
