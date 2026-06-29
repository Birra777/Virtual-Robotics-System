#include "Clock.h"

namespace vrs {

Clock::Clock() {
    Reset();
}

void Clock::Start() {
    if (!running_) {
        start_time_ = std::chrono::steady_clock::now();
        running_ = true;
    }
}

void Clock::Stop() {
    running_ = false;
}

void Clock::Reset() {
    start_time_ = std::chrono::steady_clock::now();
    sim_time_ = std::chrono::nanoseconds{0};
    last_frame_time_ = std::chrono::nanoseconds{0};
    running_ = false;
}

uint64_t Clock::GetTimeNs() const {
    return sim_time_.count();
}

float Clock::GetTimeSeconds() const {
    return sim_time_.count() / 1e9f;
}

void Clock::Advance(std::chrono::nanoseconds delta) {
    sim_time_ += delta;
}

std::chrono::nanoseconds Clock::GetDelta() {
    const auto current_time = sim_time_;
    const auto delta = current_time - last_frame_time_;
    last_frame_time_ = current_time;
    return delta;
}

} // namespace vrs
