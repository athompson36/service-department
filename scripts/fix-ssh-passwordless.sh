#!/bin/bash
# Fix passwordless SSH to 192.168.4.100

REMOTE_HOST="andrew@192.168.4.100"
LOCAL_KEY="$HOME/.ssh/id_ed25519.pub"

echo "🔧 Fixing passwordless SSH to $REMOTE_HOST"
echo ""

# Check if local key exists
if [ ! -f "$LOCAL_KEY" ]; then
    echo "❌ Local public key not found: $LOCAL_KEY"
    exit 1
fi

echo "📋 Your local public key:"
cat "$LOCAL_KEY"
echo ""

echo "🔍 Checking remote server's authorized_keys..."
echo "   (You'll need to enter your password once)"
echo ""

# Check what's on the remote server
ssh "$REMOTE_HOST" "cat ~/.ssh/authorized_keys 2>/dev/null || echo 'No authorized_keys file found'"

echo ""
echo ""
echo "📥 Copying your public key to remote server..."
echo "   (You'll need to enter your password)"
ssh-copy-id -i "$LOCAL_KEY" "$REMOTE_HOST" 2>&1

echo ""
echo "🔐 Testing passwordless SSH..."
if ssh -o PreferredAuthentications=publickey -o PasswordAuthentication=no "$REMOTE_HOST" "echo '✅ Passwordless SSH working!'" 2>/dev/null; then
    echo "✅ Passwordless SSH is now working!"
else
    echo "❌ Still not working. Checking remote permissions..."
    echo ""
    echo "Run this command manually to check remote permissions:"
    echo "ssh $REMOTE_HOST 'ls -la ~/.ssh && cat ~/.ssh/authorized_keys'"
    echo ""
    echo "The ~/.ssh directory should be 700 and authorized_keys should be 600"
    echo "Fix with: ssh $REMOTE_HOST 'chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys'"
fi

