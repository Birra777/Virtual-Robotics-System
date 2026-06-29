// Detailed Battery with Holder
$fn = 100;

union() {
    // Main Cell
    color([0.1, 0.1, 0.1])
    translate([0, 0, 25])
    cylinder(h=50, r=20, center=true);

    // Top Terminals Cap
    color([0.6, 0.6, 0.6])
    translate([0, 0, 51])
    cylinder(h=2, r=18, center=true);
    translate([8, 0, 53]) color("Red") cylinder(h=3, r=3, center=true);
    translate([-8, 0, 53]) color("Black") cylinder(h=3, r=3, center=true);

    // Battery Holder Strap
    color([0.2, 0.2, 0.2])
    translate([0, 0, 10])
    difference() {
        cube([44, 10, 20], center=true);
        cube([40, 12, 22], center=true);
    }
}
