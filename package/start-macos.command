#!/bin/sh
# Start file of the Poker APP prototype for macOS (card POKER-26).
#
# A double-click opens this file in Terminal. The file starts a small web
# server on this Mac. The server gives only the file poker-prototype.html of
# this folder. A phone in the same Wi-Fi network opens the address that the
# window shows.
#
# The file uses only programs that are a part of macOS: /bin/sh, /usr/bin/perl,
# /sbin/ifconfig, and /usr/sbin/ipconfig. It installs no program, gets no file
# from the network, sends no data to a server, and writes no file.

PAGE_FILE='poker-prototype.html'

pause_before_close() {
  printf '\nPush Return to close this window.\n'
  read -r _unused
}

stop_with_message() {
  printf '\n'
  printf '%s\n' "$@"
  pause_before_close
  exit 1
}

script_dir=$(cd "$(dirname "$0")" 2>/dev/null && pwd) ||
  stop_with_message 'The start file cannot open its folder.'
script_path="$script_dir/$(basename "$0")"
cd "$script_dir" || stop_with_message 'The start file cannot open its folder.'

if [ ! -f "$PAGE_FILE" ]; then
  stop_with_message "The file $PAGE_FILE is not in this folder." \
    "Keep start-macos.command and $PAGE_FILE in the same folder."
fi

if [ ! -x /usr/bin/perl ]; then
  stop_with_message 'This Mac does not have the program /usr/bin/perl. The start file cannot start the server.' \
    "To use the prototype on this Mac, double-click $PAGE_FILE."
fi

/usr/bin/perl -x "$script_path"
status=$?
if [ "$status" -ne 0 ]; then
  pause_before_close
fi
exit "$status"

#!/usr/bin/perl
# The web server of the start file. "perl -x" starts to read this file at the line above.
use strict;
use warnings;
use IO::Select;
use IO::Socket::INET;

my $PAGE_FILE = 'poker-prototype.html';
my $FIRST_PORT = 8000;
my $LAST_PORT = 8099;
my $READ_TIMEOUT_SECONDS = 2;
my $MAX_REQUEST_BYTES = 8192;

$| = 1;
$SIG{PIPE} = 'IGNORE';
$SIG{INT} = $SIG{TERM} = sub {
  print "\nThe server stopped.\n";
  exit 0;
};

my ($server, $port) = open_server();
if (!$server) {
  print "\nThe server cannot start. The ports $FIRST_PORT to $LAST_PORT are in use.\n";
  print "Close the other programs that use these ports. Then start this file again.\n";
  exit 1;
}
show_addresses($port);

while (1) {
  my $client = $server->accept() or next;
  answer_request($client);
  close $client;
}

# Opens the server on the first free port from 8000. The server accepts connections on all network addresses.
sub open_server {
  for my $candidate ($FIRST_PORT .. $LAST_PORT) {
    my $socket = IO::Socket::INET->new(
      LocalAddr => '0.0.0.0',
      LocalPort => $candidate,
      Proto     => 'tcp',
      Listen    => 16,
      ReuseAddr => 1,
    );
    return ($socket, $candidate) if $socket;
  }
  return;
}

sub show_addresses {
  my ($port) = @_;
  my @addresses = network_addresses();
  print "\nPoker APP prototype: the server is on.\n\n";
  if (@addresses) {
    print "Open this address on the phone. The phone must be in the same Wi-Fi network as this Mac:\n";
    print "    http://$_:$port/\n" for @addresses;
  } else {
    print "This Mac has no network address. A phone cannot open the prototype.\n";
    print "Connect this Mac to the Wi-Fi network. Then start this file again.\n";
  }
  print "\nOpen this address on this Mac:\n";
  print "    http://127.0.0.1:$port/\n\n";
  if ($port != $FIRST_PORT) {
    print "Note: the port $FIRST_PORT is in use, so the address has the port $port.\n";
    print "The browser keeps the results for each address.\n\n";
  }
  print "Keep this window open while you use the prototype.\n";
  print "To stop the server, close this window or push Control-C.\n\n";
}

# Gives the IPv4 addresses of the Wi-Fi and Ethernet interfaces (en0, en1, ...).
sub network_addresses {
  my @addresses;
  for my $interface (split ' ', command_output('/sbin/ifconfig', '-l')) {
    next unless $interface =~ /\Aen\d+\z/;
    my $address = command_output('/usr/sbin/ipconfig', 'getifaddr', $interface);
    $address =~ s/\s+//g;
    next unless $address =~ /\A\d{1,3}(?:\.\d{1,3}){3}\z/;
    next if $address =~ /\A(?:127\.|169\.254\.)/;
    push @addresses, $address;
  }
  return @addresses;
}

# Runs a program of macOS without a shell and gives its output.
sub command_output {
  my @command = @_;
  return '' unless -x $command[0];
  open(my $output, '-|', @command) or return '';
  local $/;
  my $text = <$output>;
  close $output;
  return defined $text ? $text : '';
}

sub answer_request {
  my ($client) = @_;
  binmode $client;
  my $request = read_request_head($client);
  return if $request eq '';

  my ($method, $target) = $request =~ m{\A([A-Z]+) +(\S+) +HTTP/\d\.\d\r?\n};
  if (!defined $method) {
    send_answer($client, '400 Bad Request', "Bad request\n");
    return;
  }
  my ($path) = $target =~ m{\A([^?#]*)};
  if ($path ne '/' && $path ne "/$PAGE_FILE") {
    send_answer($client, '404 Not Found', "Not found\n");
    return;
  }
  if ($method ne 'GET') {
    send_answer($client, '405 Method Not Allowed', "Method not allowed\n", 'Allow: GET');
    return;
  }
  my $page = read_page();
  if (!defined $page) {
    send_answer($client, '404 Not Found', "The file $PAGE_FILE is not in the folder of the start file.\n");
    return;
  }
  send_answer($client, '200 OK', $page, undef, 'text/html; charset=utf-8');
  my @time = localtime;
  printf "%02d:%02d:%02d  A device opened the prototype.\n", $time[2], $time[1], $time[0];
}

# Reads the request line and the headers. A request that sends nothing for 2 seconds gets no answer.
sub read_request_head {
  my ($client) = @_;
  my $selector = IO::Select->new($client);
  my $buffer = '';
  while (length($buffer) < $MAX_REQUEST_BYTES && $buffer !~ /\r?\n\r?\n/) {
    last unless $selector->can_read($READ_TIMEOUT_SECONDS);
    my $count = sysread($client, $buffer, $MAX_REQUEST_BYTES - length($buffer), length($buffer));
    last unless $count;
  }
  return $buffer;
}

sub read_page {
  open(my $handle, '<:raw', $PAGE_FILE) or return;
  local $/;
  my $content = <$handle>;
  close $handle;
  return $content;
}

sub send_answer {
  my ($client, $status, $body, $extra_header, $content_type) = @_;
  my @headers = (
    "HTTP/1.1 $status",
    'Content-Type: ' . (defined $content_type ? $content_type : 'text/plain; charset=utf-8'),
    'Content-Length: ' . length($body),
    'Cache-Control: no-store',
    'X-Content-Type-Options: nosniff',
    'Referrer-Policy: no-referrer',
    'Connection: close',
  );
  push @headers, $extra_header if defined $extra_header;
  print {$client} join("\r\n", @headers), "\r\n\r\n", $body;
}

__END__
