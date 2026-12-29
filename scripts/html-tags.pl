#!/usr/bin/env perl
# Prints every tag of one name found in HTML files, one per line, as
# file:line:<name attribute="value" ...>
# with lowercase names and double quotes, whatever lines, order and quotes the
# page was written with. A comment is not read. The shell gates that judge a tag
# read it through this file, so they recognise the same ones.
#
#   scripts/html-tags.pl meta apps/demo/site/index.html

use strict;
use warnings;

my $name  = shift;
my $value = qr/"[^"]*"|'[^']*'|[^\s"'>]+/;
local $/;
for my $file (@ARGV) {
  open my $page, '<', $file or die "$file: $!\n";
  my $html = <$page>;
  $html =~ s/(<!--.*?-->)/$1 =~ tr{\n}{}cdr/gse;
  while ($html =~ /<\Q$name\E(?=[\s\/>])((?:[^>"']|"[^"]*"|'[^']*')*)>/gi) {
    my ($attributes, $line) = ($1, 1 + (substr($html, 0, $-[0]) =~ tr/\n//));
    my $tag = "$file:$line:<$name";
    while ($attributes =~ /([^\s=\/"'>]+)(?:\s*=\s*($value))?/g) {
      my ($key, $text) = (lc $1, $2 // '');
      $text =~ s/^(["'])(.*)\1$/$2/s;
      $text =~ s/\s+/ /g;
      $text =~ s/"/&quot;/g;
      $tag .= qq( $key="$text");
    }
    print "$tag>\n";
  }
}
